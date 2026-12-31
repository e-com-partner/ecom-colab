import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import {
  UTF8_BOM,
  detectCsvDelimiter,
  parseCsv,
  sanitizeCsvCell,
  serializeCsv,
} from "@/lib/csv";
import {
  buildTunisCreatedAtFilter,
  formatTunisDateTime,
  resolvePerformancePeriod,
  tunisDayStartUtc,
  tunisNextDayStartUtc,
} from "@/lib/tunis-date";
import { evaluateOrderEligibilityAndCalculation } from "@/modules/orders/create";
import {
  CSV_EXPORT_HEADERS,
  CSV_IMPORT_TEMPLATE_HEADERS,
  normalizeGovernorate,
} from "@/modules/orders/import-service";
import { GOVERNORATES } from "@/modules/orders/labels";
import { RATE_LIMITS } from "@/lib/rate-limit";
import { fr } from "@/lib/i18n/dictionaries/fr";
import { ar } from "@/lib/i18n/dictionaries/ar";
import { en } from "@/lib/i18n/dictionaries/en";

describe("Batch 8 — CSV helpers (BOM, formula injection, parser)", () => {
  it("serializes with UTF-8 BOM, semicolon delimiter, and neutralizes formula prefixes", () => {
    const csv = serializeCsv(
      ["col1", "col2", "col3"],
      [
        ["=1+1", "+cmd", "-minus"],
        ["@SUM(A1)", "\ttab", "\rcr"],
        ["منتج عربي", 'texte ; avec "guillemets"', "normal"],
      ],
    );

    expect(csv.startsWith(UTF8_BOM)).toBe(true);
    expect(sanitizeCsvCell("=CMD()")).toBe("'=CMD()");
    expect(sanitizeCsvCell("+123")).toBe("'+123");
    expect(sanitizeCsvCell("-100")).toBe("'-100");
    expect(sanitizeCsvCell("@mention")).toBe("'@mention");
    expect(sanitizeCsvCell("\thello")).toBe("'\thello");
    expect(sanitizeCsvCell("\rworld")).toBe("'\rworld");
    expect(sanitizeCsvCell("26 460 677")).toBe("26 460 677");

    const parsed = parseCsv(csv);
    expect(parsed.delimiter).toBe(";");
    expect(parsed.headers).toEqual(["col1", "col2", "col3"]);
    expect(parsed.rows).toHaveLength(3);
    expect(parsed.rows[0].fields).toEqual(["'=1+1", "'+cmd", "'-minus"]);
    expect(parsed.rows[2].fields).toEqual(["منتج عربي", 'texte ; avec "guillemets"', "normal"]);
  });

  it("auto-detects comma vs semicolon on the header line and parses quoted multiline fields", () => {
    const commaCsv = [
      "reference_produit,quantite,prix_vente,nom_client,telephone,gouvernorat,ville,adresse,notes",
      'prod-1,2,,"سارة بن علي",22334455,Tunis,La Marsa,"12 rue de la Plage',
      'Appartement 4","Note ""importante"""',
    ].join("\r\n");

    expect(detectCsvDelimiter(commaCsv)).toBe(",");
    const parsed = parseCsv(commaCsv);
    expect(parsed.delimiter).toBe(",");
    expect(parsed.rows).toHaveLength(1);
    expect(parsed.rows[0].rowNumber).toBe(1);
    expect(parsed.rows[0].fields[3]).toBe("سارة بن علي");
    expect(parsed.rows[0].fields[7]).toBe("12 rue de la Plage\r\nAppartement 4");
    expect(parsed.rows[0].fields[8]).toBe('Note "importante"');
  });

  it("keeps CSV export and import headers invariant", () => {
    expect(CSV_EXPORT_HEADERS).toEqual([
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
    ]);
    expect(CSV_IMPORT_TEMPLATE_HEADERS).toEqual([
      "reference_produit",
      "quantite",
      "prix_vente",
      "nom_client",
      "telephone",
      "gouvernorat",
      "ville",
      "adresse",
      "notes",
    ]);
  });
});

describe("Batch 8 — Africa/Tunis date boundaries and period resolution", () => {
  it("resolves exact Africa/Tunis day boundaries (UTC+1)", () => {
    expect(tunisDayStartUtc("2026-05-10")?.toISOString()).toBe("2026-05-09T23:00:00.000Z");
    expect(tunisNextDayStartUtc("2026-05-10")?.toISOString()).toBe("2026-05-10T23:00:00.000Z");
    expect(tunisDayStartUtc("2026-02-30")).toBeNull();
    expect(tunisDayStartUtc("not-a-date")).toBeNull();

    const range = buildTunisCreatedAtFilter({ from: "2026-05-10", to: "2026-05-10" });
    expect(range?.gte?.toISOString()).toBe("2026-05-09T23:00:00.000Z");
    expect(range?.lt?.toISOString()).toBe("2026-05-10T23:00:00.000Z");

    expect(formatTunisDateTime(new Date("2026-05-09T23:15:00.000Z"))).toBe("2026-05-10 00:15");
  });

  it("computes 7d, 30d, month, and all presets anchored to Africa/Tunis today", () => {
    // 2026-06-10T23:30:00Z is already 2026-06-11 00:30 in Africa/Tunis!
    const now = new Date("2026-06-10T23:30:00.000Z");

    const p7 = resolvePerformancePeriod({ preset: "7d" }, now);
    expect(p7.preset).toBe("7d");
    expect(p7.from).toBe("2026-06-05");
    expect(p7.to).toBe("2026-06-11");

    const p30 = resolvePerformancePeriod({ preset: "30d" }, now);
    expect(p30.from).toBe("2026-05-13");
    expect(p30.to).toBe("2026-06-11");

    const pMonth = resolvePerformancePeriod({ preset: "month" }, now);
    expect(pMonth.from).toBe("2026-06-01");
    expect(pMonth.to).toBe("2026-06-11");

    const pAll = resolvePerformancePeriod({}, now);
    expect(pAll.preset).toBe("all");
    expect(pAll.createdAtFilter).toBeUndefined();
  });
});

describe("Batch 8 — Shared eligibility & governorate rules", () => {
  const baseProduct = {
    status: "ACTIVE" as const,
    stockQuantity: 10,
    sellingPrice: 60,
    purchaseCost: 25,
    packagingCost: 1,
    deliveryCost: 7,
  };
  const basePartner = {
    defaultCommissionType: null,
    defaultCommissionValue: null,
  };
  const baseAssignment = {
    status: "ACTIVE" as const,
    commissionType: null,
    commissionValue: null,
  };

  it("shares eligibility, dynamic minContribution, stock override, and minimum price math", () => {
    const ok = evaluateOrderEligibilityAndCalculation({
      assignment: baseAssignment,
      product: baseProduct,
      partner: basePartner,
      globalCommission: { commissionType: "PERCENTAGE", commissionValue: 30 },
      minContribution: 7,
      quantity: 1,
      sellingPrice: undefined,
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.sellingPrice.toNumber()).toBe(60);
      expect(ok.calculation.contribution.toNumber()).toBe(27);
      expect(ok.calculation.partnerEarning.toNumber()).toBe(8.1);
    }

    // Dynamic minContribution threshold (12 instead of hardcoded 7)
    const lowContrib = evaluateOrderEligibilityAndCalculation({
      assignment: baseAssignment,
      product: baseProduct,
      partner: basePartner,
      globalCommission: { commissionType: "PERCENTAGE", commissionValue: 30 },
      minContribution: 12,
      quantity: 1,
      sellingPrice: 44, // 44 - (25 + 1 + 7) = 11 <= 12
    });
    expect(lowContrib.ok).toBe(false);
    if (!lowContrib.ok) {
      expect(lowContrib.code).toBe("INSUFFICIENT_CONTRIBUTION");
      expect(lowContrib.minThreshold).toBe(12);
      expect(lowContrib.minAllowed).toBe(45.01);
    }

    const lowStock = evaluateOrderEligibilityAndCalculation({
      assignment: baseAssignment,
      product: baseProduct,
      partner: basePartner,
      globalCommission: { commissionType: "PERCENTAGE", commissionValue: 30 },
      minContribution: 7,
      quantity: 4,
      availableStockOverride: 2,
    });
    expect(lowStock.ok).toBe(false);
    if (!lowStock.ok) {
      expect(lowStock.code).toBe("INSUFFICIENT_STOCK");
      expect(lowStock.availableStock).toBe(2);
    }
  });

  it("normalizes valid Tunisian governorates and rejects non-governorates", () => {
    for (const g of GOVERNORATES) {
      expect(normalizeGovernorate(g)).toBe(g);
    }
    expect(normalizeGovernorate("beja")).toBe("Béja");
    expect(normalizeGovernorate("kebili")).toBe("Kébili");
    expect(normalizeGovernorate("ben arous")).toBe("Ben Arous");
    expect(normalizeGovernorate("Paris")).toBeNull();
    expect(normalizeGovernorate("")).toBeNull();
  });

  it("keeps existing rate limits untouched while defining ORDER_CSV_IMPORT", () => {
    expect(RATE_LIMITS.LOGIN).toEqual({ limit: 10, windowSeconds: 300 });
    expect(RATE_LIMITS.WITHDRAWAL_REQUEST).toEqual({ limit: 5, windowSeconds: 3600 });
    expect(RATE_LIMITS.ORDER_CSV_IMPORT.limit).toBeGreaterThan(0);
    expect(RATE_LIMITS.ORDER_CSV_IMPORT.windowSeconds).toBeGreaterThan(0);
  });

  it("provides full FR/AR/EN dictionary coverage and LTR bidi isolation in Batch 8 views", () => {
    const frKeys = Object.keys(fr.orders.csvImport).sort();
    const arKeys = Object.keys(ar.orders.csvImport).sort();
    const enKeys = Object.keys(en.orders.csvImport).sort();
    expect(arKeys).toEqual(frKeys);
    expect(enKeys).toEqual(frKeys);

    const perfFr = Object.keys(fr.performances).sort();
    expect(Object.keys(ar.performances).sort()).toEqual(perfFr);
    expect(Object.keys(en.performances).sort()).toEqual(perfFr);

    const repoRoot = process.cwd();
    const pages = [
      path.join(repoRoot, "src", "app", "(partner)", "mes-commandes", "page.tsx"),
      path.join(repoRoot, "src", "app", "(partner)", "mes-commandes", "importer", "csv-import-client.tsx"),
      path.join(repoRoot, "src", "app", "(partner)", "mes-performances", "page.tsx"),
      path.join(repoRoot, "src", "app", "(partner)", "mes-performances", "product-perf-table.tsx"),
    ];
    for (const file of pages) {
      const content = fs.readFileSync(file, "utf8");
      expect(content).toContain('dir="ltr"');
    }
  });
});
