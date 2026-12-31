import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parseCsv, serializeCsv } from "@/lib/csv";
import { d, roundMoney } from "@/lib/money";
import { formatTunisDateTime } from "@/lib/tunis-date";
import { getDictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/types";
import { readPartnerLevel } from "@/modules/finance/performance-service";
import { getGlobalCommission, getMinOrderContribution } from "@/modules/settings/service";
import {
  CONFIRMATION_TEXT,
  GOVERNORATES,
  createOrderBaseSchema,
  normalizePhone,
} from "./schemas";
import { createOrder, evaluateOrderEligibilityAndCalculation, OrderError } from "./create";
import { buildPartnerOrdersWhere, type PartnerOrderListFilters } from "./queries";

export const CSV_IMPORT_MAX_ROWS = 50;
export const CSV_IMPORT_MAX_BYTES = 200 * 1024; // 200 KiB
export const DUPLICATE_LOOKBACK_DAYS = 7;

export const CSV_EXPORT_HEADERS = [
  "numero",
  "date",
  "client",
  "telephone",
  "gouvernorat",
  "ville",
  "adresse",
  "produit",
  "quantite",
  "prix_unitaire",
  "total",
  "votre_gain",
  "statut",
  "numero_suivi",
] as const;

export const CSV_IMPORT_TEMPLATE_HEADERS = [
  "reference_produit",
  "quantite",
  "prix_vente",
  "nom_client",
  "telephone",
  "gouvernorat",
  "ville",
  "adresse",
  "notes",
] as const;

const REQUIRED_IMPORT_HEADERS = [
  "reference_produit",
  "quantite",
  "nom_client",
  "telephone",
  "gouvernorat",
  "ville",
  "adresse",
] as const;

export const CSV_IMPORT_PRODUCTS_HEADERS = [
  "reference_produit",
  "nom",
  "prix_catalogue",
  "stock",
] as const;

function stripDiacriticsLower(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

const GOVERNORATE_LOOKUP = new Map<string, (typeof GOVERNORATES)[number]>(
  GOVERNORATES.map((g) => [stripDiacriticsLower(g), g]),
);

/** Matches an official Tunisian governorate (case/accent tolerant), or returns null. */
export function normalizeGovernorate(raw: string): (typeof GOVERNORATES)[number] | null {
  const key = stripDiacriticsLower(raw);
  if (!key) return null;
  return GOVERNORATE_LOOKUP.get(key) ?? null;
}

function formatTemplate(tpl: string, vars: Record<string, string | number>): string {
  let out = tpl;
  for (const [k, v] of Object.entries(vars)) {
    out = out.split(`{${k}}`).join(String(v));
  }
  return out;
}

type CsvImportDict = ReturnType<typeof getDictionary>["orders"]["csvImport"];

function formatEligibilityFailure(
  evalResult: Extract<ReturnType<typeof evaluateOrderEligibilityAndCalculation>, { ok: false }>,
  minContribution: number,
  cDict: CsvImportDict,
  locale: Locale,
): string {
  const iso = (val: string | number) => (locale === "ar" ? `\u2066${val}\u2069` : String(val));
  switch (evalResult.code) {
    case "PRODUCT_NOT_ASSIGNED":
      return cDict.errProductNotAssigned;
    case "PRODUCT_UNAVAILABLE":
      return cDict.errProductUnavailable;
    case "INSUFFICIENT_STOCK":
      return formatTemplate(cDict.errInsufficientStock, {
        available: iso(evalResult.availableStock ?? 0),
      });
    case "INSUFFICIENT_CONTRIBUTION":
      return formatTemplate(cDict.errInsufficientContribution, {
        minThreshold: iso((evalResult.minThreshold ?? minContribution).toFixed(2)),
        contribution: iso((evalResult.contribution ?? 0).toFixed(2)),
        minAllowed: iso((evalResult.minAllowed ?? 0).toFixed(3)),
      });
    default:
      return evalResult.message;
  }
}

function parsePositiveDecimalText(raw: string): number | null {
  const clean = raw.trim().replace(",", ".");
  if (!/^\d+(?:\.\d{1,3})?$/.test(clean)) return null;
  const num = Number(clean);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function parseStrictInt(raw: string): number | null {
  const clean = raw.trim();
  if (!/^\d+$/.test(clean)) return null;
  const n = Number(clean);
  return Number.isSafeInteger(n) ? n : null;
}

/**
 * Exports all orders matching the partner's active filters as Excel-ready CSV
 * (UTF-8 BOM, `;` separator, formula-injection protected, zero internal cost fields).
 */
export async function exportPartnerOrdersCsv(
  partnerId: string,
  filters: Omit<PartnerOrderListFilters, "page">,
  locale: Locale,
): Promise<string> {
  const dict = getDictionary(locale);
  const where: Prisma.OrderWhereInput = buildPartnerOrdersWhere(partnerId, filters);

  const orders = await prisma.order.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: {
      orderNumber: true,
      createdAt: true,
      quantity: true,
      unitSellingPrice: true,
      partnerEarning: true,
      status: true,
      customer: {
        select: {
          fullName: true,
          phone: true,
          governorate: true,
          city: true,
          address: true,
        },
      },
      items: {
        select: {
          productName: true,
        },
      },
      shipment: {
        select: {
          trackingNumber: true,
        },
      },
    },
  });

  const rows = orders.map((o) => {
    const unitPrice = roundMoney(d(o.unitSellingPrice.toString()));
    const total = roundMoney(unitPrice.times(o.quantity));
    const earning = roundMoney(d(o.partnerEarning.toString()));
    const productName = o.items.map((i) => i.productName).join(" + ");
    const statusLabel = dict.statuses.order[o.status] ?? o.status;

    return [
      o.orderNumber,
      formatTunisDateTime(o.createdAt),
      o.customer.fullName,
      o.customer.phone,
      o.customer.governorate,
      o.customer.city,
      o.customer.address,
      productName,
      o.quantity,
      unitPrice.toFixed(3),
      total.toFixed(3),
      earning.toFixed(3),
      statusLabel,
      o.shipment?.trackingNumber ?? "",
    ];
  });

  return serializeCsv(CSV_EXPORT_HEADERS, rows, { delimiter: ";", bom: true });
}

/** Downloads the canonical CSV import template with fixed column headers. */
export function buildImportTemplateCsv(): string {
  return serializeCsv(CSV_IMPORT_TEMPLATE_HEADERS, [], { delimiter: ";", bom: true });
}

/** Exports only actively assigned products for the session partner (slug, name, price, stock). */
export async function buildPartnerAssignedProductsCsv(partnerId: string): Promise<string> {
  const assignments = await prisma.partnerProduct.findMany({
    where: {
      partnerId,
      status: "ACTIVE",
      product: { status: { in: ["ACTIVE", "OUT_OF_STOCK"] } },
    },
    orderBy: { assignedAt: "desc" },
    select: {
      product: {
        select: {
          slug: true,
          name: true,
          sellingPrice: true,
          stockQuantity: true,
        },
      },
    },
  });

  const rows = assignments.map((a) => [
    a.product.slug,
    a.product.name,
    roundMoney(d(a.product.sellingPrice.toString())).toFixed(3),
    a.product.stockQuantity,
  ]);

  return serializeCsv(CSV_IMPORT_PRODUCTS_HEADERS, rows, { delimiter: ";", bom: true });
}

export type CsvImportRowInput = {
  rowNumber: number;
  productRef: string;
  quantityRaw: string;
  sellingPriceRaw: string;
  customerFullName: string;
  phoneRaw: string;
  governorateRaw: string;
  city: string;
  address: string;
  notes: string;
};

export type CsvPreviewRow = CsvImportRowInput & {
  productId: string | null;
  productName: string | null;
  normalizedPhone: string;
  normalizedGovernorate: string | null;
  quantity: number | null;
  unitSellingPrice: number | null;
  isCustomPrice: boolean;
  totalAmount: number | null;
  estimatedEarning: number | null;
  errors: string[];
  duplicateWarnings: string[];
  isDuplicate: boolean;
  valid: boolean;
  defaultSelected: boolean;
};

export type CsvPreviewResponse =
  | {
      ok: true;
      delimiter: ";" | ",";
      previewedAt: string;
      rows: CsvPreviewRow[];
      summary: {
        total: number;
        valid: number;
        errors: number;
        duplicates: number;
        estimatedTotalEarning: number;
      };
    }
  | {
      ok: false;
      errorCode: "FILE_TOO_LARGE" | "EMPTY_FILE" | "TOO_MANY_ROWS" | "MISSING_HEADERS";
      error: string;
    };

/**
 * Step 1: Read-only CSV preview. Zero DB writes.
 * Reuses `createOrderBaseSchema` + shared `evaluateOrderEligibilityAndCalculation`.
 */
export async function previewPartnerOrderImport(
  partnerId: string,
  rawText: string,
  locale: Locale,
  byteLength: number = Buffer.byteLength(rawText, "utf8"),
): Promise<CsvPreviewResponse> {
  const dict = getDictionary(locale);
  const cDict = dict.orders.csvImport;

  if (byteLength > CSV_IMPORT_MAX_BYTES) {
    return { ok: false, errorCode: "FILE_TOO_LARGE", error: cDict.errFileTooLarge };
  }

  const parsed = parseCsv(rawText);
  if (parsed.headers.length === 0) {
    return { ok: false, errorCode: "EMPTY_FILE", error: cDict.errEmptyFile };
  }

  const headerIndex = new Map<string, number>();
  parsed.headers.forEach((h, idx) => {
    const key = h.trim().toLowerCase();
    if (key && !headerIndex.has(key)) headerIndex.set(key, idx);
  });

  const missingHeaders = REQUIRED_IMPORT_HEADERS.filter((h) => !headerIndex.has(h));
  if (missingHeaders.length > 0) {
    return {
      ok: false,
      errorCode: "MISSING_HEADERS",
      error: formatTemplate(cDict.errMissingHeaders, {
        cols: missingHeaders.join(", "),
      }),
    };
  }

  if (parsed.rows.length === 0) {
    return { ok: false, errorCode: "EMPTY_FILE", error: cDict.errEmptyFile };
  }
  if (parsed.rows.length > CSV_IMPORT_MAX_ROWS) {
    return {
      ok: false,
      errorCode: "TOO_MANY_ROWS",
      error: formatTemplate(cDict.errTooManyRows, { max: CSV_IMPORT_MAX_ROWS }),
    };
  }

  const cell = (fields: string[], col: (typeof CSV_IMPORT_TEMPLATE_HEADERS)[number]) => {
    const idx = headerIndex.get(col);
    return idx !== undefined ? (fields[idx] ?? "").trim() : "";
  };

  const rowInputs: CsvImportRowInput[] = parsed.rows.map((r) => ({
    rowNumber: r.rowNumber,
    productRef: cell(r.fields, "reference_produit"),
    quantityRaw: cell(r.fields, "quantite"),
    sellingPriceRaw: cell(r.fields, "prix_vente"),
    customerFullName: cell(r.fields, "nom_client"),
    phoneRaw: cell(r.fields, "telephone"),
    governorateRaw: cell(r.fields, "gouvernorat"),
    city: cell(r.fields, "ville"),
    address: cell(r.fields, "adresse"),
    notes: cell(r.fields, "notes"),
  }));

  const [partner, assignments, globalCommission, minContribution, performanceLevel] =
    await Promise.all([
      prisma.partner.findUnique({
        where: { id: partnerId },
        select: {
          id: true,
          defaultCommissionType: true,
          defaultCommissionValue: true,
        },
      }),
      prisma.partnerProduct.findMany({
        where: { partnerId },
        include: { product: true },
      }),
      getGlobalCommission(),
      getMinOrderContribution(),
      readPartnerLevel(prisma, partnerId),
    ]);

  const assignmentBySlug = new Map(
    assignments.map((a) => [a.product.slug.trim().toLowerCase(), a]),
  );

  const normalizedPhones = Array.from(
    new Set(
      rowInputs
        .map((r) => normalizePhone(r.phoneRaw))
        .filter((p) => /^\d{8}$/.test(p)),
    ),
  );

  const sevenDaysAgo = new Date(
    Date.now() - DUPLICATE_LOOKBACK_DAYS * 24 * 60 * 60 * 1000,
  );

  const recentOrders =
    normalizedPhones.length > 0
      ? await prisma.order.findMany({
          where: {
            partnerId,
            status: { not: "CANCELLED" },
            createdAt: { gte: sevenDaysAgo },
            customer: { phone: { in: normalizedPhones } },
          },
          orderBy: { createdAt: "desc" },
          select: {
            orderNumber: true,
            customer: { select: { phone: true } },
            items: { select: { productId: true } },
          },
        })
      : [];

  const recentOrderByKey = new Map<string, number>();
  for (const o of recentOrders) {
    for (const item of o.items) {
      const k = `${o.customer.phone}:${item.productId}`;
      if (!recentOrderByKey.has(k)) {
        recentOrderByKey.set(k, o.orderNumber);
      }
    }
  }

  const remainingStockByProductId = new Map<string, number>();
  for (const a of assignments) {
    remainingStockByProductId.set(a.product.id, a.product.stockQuantity);
  }

  const firstFileOccurrenceByKey = new Map<string, number>();
  const previewRows: CsvPreviewRow[] = [];

  for (const row of rowInputs) {
    const errors: string[] = [];
    const duplicateWarnings: string[] = [];

    const refKey = row.productRef.trim().toLowerCase();
    const assignment = refKey ? assignmentBySlug.get(refKey) ?? null : null;

    if (!refKey) {
      errors.push(cDict.errMissingProductRef);
    } else if (!assignment || assignment.status !== "ACTIVE") {
      errors.push(cDict.errProductNotAssigned);
    }

    const parsedQty = parseStrictInt(row.quantityRaw);
    if (parsedQty === null || parsedQty < 1 || parsedQty > 99) {
      errors.push(cDict.errInvalidQuantity);
    }

    let parsedSellingPrice: number | undefined;
    if (row.sellingPriceRaw.length > 0) {
      const p = parsePositiveDecimalText(row.sellingPriceRaw);
      if (p === null) {
        errors.push(cDict.errInvalidSellingPrice);
      } else {
        parsedSellingPrice = p;
      }
    }

    const normalizedPhone = normalizePhone(row.phoneRaw);
    const normalizedGovernorate = normalizeGovernorate(row.governorateRaw);
    if (!normalizedGovernorate) {
      errors.push(cDict.errInvalidGovernorate);
    }

    // Reuse canonical createOrderBaseSchema for shared field rules (phone, lengths, etc.)
    const schemaCheck = createOrderBaseSchema.safeParse({
      productId: assignment?.product.id ?? "__missing__",
      quantity: parsedQty ?? 1,
      sellingPrice: parsedSellingPrice,
      customerFullName: row.customerFullName,
      phone: row.phoneRaw,
      governorate: normalizedGovernorate ?? "Tunis",
      city: row.city,
      address: row.address,
      notes: row.notes,
      confirmationMethod: "PARTNER",
      confirmed: "on",
    });

    if (!schemaCheck.success) {
      const seenPaths = new Set<string>();
      for (const issue of schemaCheck.error.issues) {
        const key = String(issue.path[0] ?? "");
        if (seenPaths.has(key)) continue;
        seenPaths.add(key);
        if (key === "phone") errors.push(cDict.errInvalidPhone);
        else if (key === "customerFullName") errors.push(cDict.errInvalidCustomerName);
        else if (key === "city") errors.push(cDict.errInvalidCity);
        else if (key === "address") errors.push(cDict.errInvalidAddress);
        else if (key === "notes") errors.push(cDict.errNotesTooLong);
      }
    }

    let unitSellingPrice: number | null = null;
    let isCustomPrice = false;
    let totalAmount: number | null = null;
    let estimatedEarning: number | null = null;

    const effectiveQty = parsedQty !== null && parsedQty >= 1 && parsedQty <= 99 ? parsedQty : 1;

    if (assignment && assignment.status === "ACTIVE" && partner) {
      const availableStock =
        remainingStockByProductId.get(assignment.product.id) ??
        assignment.product.stockQuantity;

      const evalResult = evaluateOrderEligibilityAndCalculation({
        assignment,
        product: assignment.product,
        partner,
        performanceLevel,
        globalCommission,
        minContribution,
        quantity: effectiveQty,
        sellingPrice: parsedSellingPrice,
        confirmationMethod: "PARTNER",
        availableStockOverride: availableStock,
      });

      if (!evalResult.ok) {
        const skipStockDup =
          evalResult.code === "INSUFFICIENT_STOCK" &&
          (parsedQty === null || parsedQty < 1 || parsedQty > 99);
        const skipContribDup =
          evalResult.code === "INSUFFICIENT_CONTRIBUTION" &&
          row.sellingPriceRaw.length > 0 &&
          parsedSellingPrice === undefined;
        if (!skipStockDup && !skipContribDup) {
          errors.push(formatEligibilityFailure(evalResult, minContribution, cDict, locale));
        }
      } else {
        unitSellingPrice = evalResult.sellingPrice.toNumber();
        isCustomPrice = evalResult.isCustomSellingPrice;
        totalAmount = evalResult.calculation.revenue.toNumber();
        estimatedEarning = evalResult.calculation.partnerEarning.toNumber();
      }
    }

    // Reserve cumulative stock only for rows that pass all validation checks.
    if (
      errors.length === 0 &&
      assignment &&
      parsedQty !== null &&
      parsedQty >= 1 &&
      parsedQty <= 99
    ) {
      const currentRem = remainingStockByProductId.get(assignment.product.id) ?? 0;
      remainingStockByProductId.set(assignment.product.id, Math.max(0, currentRem - parsedQty));
    }

    // Duplicate detection (1) within file and (2) DB last 7 days non-cancelled.
    if (/^\d{8}$/.test(normalizedPhone) && refKey) {
      const targetId = assignment?.product.id ?? `ref:${refKey}`;
      const fileDupKey = `${normalizedPhone}:${targetId}`;
      const firstRow = firstFileOccurrenceByKey.get(fileDupKey);
      if (firstRow !== undefined) {
        duplicateWarnings.push(formatTemplate(cDict.warnFileDuplicate, { row: firstRow }));
      } else {
        firstFileOccurrenceByKey.set(fileDupKey, row.rowNumber);
      }

      if (assignment) {
        const dbDupOrderNum = recentOrderByKey.get(`${normalizedPhone}:${assignment.product.id}`);
        if (dbDupOrderNum !== undefined) {
          duplicateWarnings.push(
            formatTemplate(cDict.warnRecentOrderDuplicate, { orderNumber: dbDupOrderNum }),
          );
        }
      }
    }

    const valid = errors.length === 0;
    const isDuplicate = duplicateWarnings.length > 0;

    previewRows.push({
      ...row,
      productId: assignment?.status === "ACTIVE" ? assignment.product.id : null,
      productName: assignment?.status === "ACTIVE" ? assignment.product.name : null,
      normalizedPhone,
      normalizedGovernorate,
      quantity: parsedQty,
      unitSellingPrice,
      isCustomPrice,
      totalAmount,
      estimatedEarning,
      errors,
      duplicateWarnings,
      isDuplicate,
      valid,
      defaultSelected: valid && !isDuplicate,
    });
  }

  const validCount = previewRows.filter((r) => r.valid).length;
  const errorCount = previewRows.filter((r) => !r.valid).length;
  const duplicateCount = previewRows.filter((r) => r.isDuplicate).length;
  const estimatedTotalEarning = previewRows
    .filter((r) => r.defaultSelected && r.estimatedEarning !== null)
    .reduce((acc, r) => acc.plus(d(r.estimatedEarning ?? 0)), d(0))
    .toNumber();

  return {
    ok: true,
    delimiter: parsed.delimiter,
    previewedAt: new Date().toISOString(),
    rows: previewRows,
    summary: {
      total: previewRows.length,
      valid: validCount,
      errors: errorCount,
      duplicates: duplicateCount,
      estimatedTotalEarning,
    },
  };
}

export type CsvCommitRowPayload = CsvImportRowInput & {
  allowDuplicate: boolean;
};

export type CsvCommitCreatedItem = {
  rowNumber: number;
  orderId: string;
  orderNumber: number;
  productName: string;
  customerFullName: string;
  totalAmount: number;
  partnerEarning: number;
};

export type CsvCommitFailedItem = {
  rowNumber: number;
  customerFullName: string;
  productRef: string;
  reason: string;
};

export type CsvCommitResult = {
  ok: true;
  created: CsvCommitCreatedItem[];
  failed: CsvCommitFailedItem[];
};

/**
 * Step 2: Re-reads and re-validates every selected row on the server, re-checks
 * 7-day duplicates against DB before creation, and creates orders one by one via
 * canonical `createOrder(..., mode: "PARTNER", confirmed: "on")`.
 */
export async function commitPartnerOrderImportChunk(params: {
  partnerId: string;
  actorId: string;
  rows: CsvCommitRowPayload[];
  confirmationAccepted: boolean;
  confirmationText: string;
  locale: Locale;
}): Promise<CsvCommitResult | { ok: false; error: string; status: number }> {
  const dict = getDictionary(params.locale);
  const cDict = dict.orders.csvImport;

  if (!params.confirmationAccepted || params.confirmationText !== CONFIRMATION_TEXT) {
    return { ok: false, error: cDict.errConfirmationRequired, status: 400 };
  }
  if (!Array.isArray(params.rows) || params.rows.length === 0) {
    return { ok: false, error: cDict.errNoValidSelected, status: 400 };
  }
  if (params.rows.length > CSV_IMPORT_MAX_ROWS) {
    return {
      ok: false,
      error: formatTemplate(cDict.errTooManyRows, { max: CSV_IMPORT_MAX_ROWS }),
      status: 400,
    };
  }

  const [partner, assignments, globalCommission, minContribution, performanceLevel] =
    await Promise.all([
      prisma.partner.findUnique({
        where: { id: params.partnerId },
        select: {
          id: true,
          defaultCommissionType: true,
          defaultCommissionValue: true,
        },
      }),
      prisma.partnerProduct.findMany({
        where: { partnerId: params.partnerId, status: "ACTIVE" },
        include: { product: true },
      }),
      getGlobalCommission(),
      getMinOrderContribution(),
      readPartnerLevel(prisma, params.partnerId),
    ]);
  const assignmentBySlug = new Map(
    assignments.map((a) => [a.product.slug.trim().toLowerCase(), a]),
  );

  const created: CsvCommitCreatedItem[] = [];
  const failed: CsvCommitFailedItem[] = [];
  const seenKeysInBatch = new Set<string>();
  const sevenDaysAgo = new Date(
    Date.now() - DUPLICATE_LOOKBACK_DAYS * 24 * 60 * 60 * 1000,
  );

  for (const row of params.rows) {
    const fail = (reason: string) => {
      failed.push({
        rowNumber: row.rowNumber,
        customerFullName: row.customerFullName,
        productRef: row.productRef,
        reason,
      });
    };

    const refKey = String(row.productRef ?? "").trim().toLowerCase();
    const assignment = refKey ? assignmentBySlug.get(refKey) : undefined;
    if (!assignment) {
      fail(cDict.errProductNotAssigned);
      continue;
    }

    const parsedQty = parseStrictInt(String(row.quantityRaw ?? ""));
    if (parsedQty === null || parsedQty < 1 || parsedQty > 99) {
      fail(cDict.errInvalidQuantity);
      continue;
    }

    let parsedPrice: number | undefined;
    const rawPrice = String(row.sellingPriceRaw ?? "").trim();
    if (rawPrice.length > 0) {
      const p = parsePositiveDecimalText(rawPrice);
      if (p === null) {
        fail(cDict.errInvalidSellingPrice);
        continue;
      }
      parsedPrice = p;
    }

    const gov = normalizeGovernorate(String(row.governorateRaw ?? ""));
    if (!gov) {
      fail(cDict.errInvalidGovernorate);
      continue;
    }

    const schemaCheck = createOrderBaseSchema.safeParse({
      productId: assignment.product.id,
      quantity: parsedQty,
      sellingPrice: parsedPrice,
      customerFullName: row.customerFullName,
      phone: row.phoneRaw,
      governorate: gov,
      city: row.city,
      address: row.address,
      notes: row.notes,
      confirmationMethod: "PARTNER",
      confirmed: "on",
    });

    if (!schemaCheck.success) {
      const firstPath = String(schemaCheck.error.issues[0]?.path[0] ?? "");
      const localized =
        firstPath === "phone"
          ? cDict.errInvalidPhone
          : firstPath === "customerFullName"
            ? cDict.errInvalidCustomerName
            : firstPath === "city"
              ? cDict.errInvalidCity
              : firstPath === "address"
                ? cDict.errInvalidAddress
                : firstPath === "notes"
                  ? cDict.errNotesTooLong
                  : schemaCheck.error.issues[0]?.message ?? cDict.errServerUnexpected;
      fail(localized);
      continue;
    }

    const validData = schemaCheck.data;
    const dupKey = `${validData.phone}:${assignment.product.id}`;

    // Server-side duplicate re-check before calling createOrder:
    // - Always reject an intra-batch duplicate unless partner explicitly allowed duplicate.
    // - If partner did NOT allow duplicate (row became duplicate since preview / double-submit),
    //   reject whenever any non-cancelled order from the last 7 days matches phone+product.
    if (!row.allowDuplicate) {
      if (seenKeysInBatch.has(dupKey)) {
        fail(cDict.errBatchDuplicateBlocked);
        continue;
      }
      const existingRecent = await prisma.order.findFirst({
        where: {
          partnerId: params.partnerId,
          status: { not: "CANCELLED" },
          createdAt: { gte: sevenDaysAgo },
          customer: { phone: validData.phone },
          items: { some: { productId: assignment.product.id } },
        },
        orderBy: { createdAt: "desc" },
        select: { orderNumber: true },
      });
      if (existingRecent) {
        fail(
          formatTemplate(cDict.errDuplicateBlockedAtCommit, {
            orderNumber: existingRecent.orderNumber,
          }),
        );
        continue;
      }
    }

    if (partner) {
      // Refresh product stock right before checking eligibility so failures carry localized reasons.
      const freshProduct = await prisma.product.findUnique({
        where: { id: assignment.product.id },
      });
      const preEval = evaluateOrderEligibilityAndCalculation({
        assignment,
        product: freshProduct ?? assignment.product,
        partner,
        performanceLevel,
        globalCommission,
        minContribution,
        quantity: validData.quantity,
        sellingPrice: validData.sellingPrice,
        confirmationMethod: "PARTNER",
      });
      if (!preEval.ok) {
        fail(formatEligibilityFailure(preEval, minContribution, cDict, params.locale));
        continue;
      }
    }

    try {
      const order = await createOrder(
        {
          productId: assignment.product.id,
          quantity: validData.quantity,
          sellingPrice: validData.sellingPrice,
          customerFullName: validData.customerFullName,
          phone: validData.phone,
          governorate: validData.governorate,
          city: validData.city,
          address: validData.address,
          notes: validData.notes ?? "",
          confirmationMethod: "PARTNER",
          confirmed: "on",
        },
        { partnerId: params.partnerId, actorId: params.actorId },
      );

      seenKeysInBatch.add(dupKey);
      const totalAmount = roundMoney(
        d(order.unitSellingPrice.toString()).times(order.quantity),
      ).toNumber();
      created.push({
        rowNumber: row.rowNumber,
        orderId: order.id,
        orderNumber: order.orderNumber,
        productName: assignment.product.name,
        customerFullName: validData.customerFullName,
        totalAmount,
        partnerEarning: roundMoney(d(order.partnerEarning.toString())).toNumber(),
      });
    } catch (err) {
      if (err instanceof OrderError) {
        fail(err.message);
      } else {
        fail(cDict.errServerUnexpected);
      }
    }
  }

  return { ok: true, created, failed };
}
