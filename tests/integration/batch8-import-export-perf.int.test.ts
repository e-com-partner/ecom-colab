import crypto from "node:crypto";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { createOrder } from "@/modules/orders/create";
import { changeOrderStatus } from "@/modules/orders/status";
import { getPartnerPerformanceData } from "@/modules/analytics/partner";
import {
  buildPartnerAssignedProductsCsv,
  commitPartnerOrderImportChunk,
  exportPartnerOrdersCsv,
  previewPartnerOrderImport,
} from "@/modules/orders/import-service";
import { listPartnerOrders } from "@/modules/orders/queries";
import { CONFIRMATION_TEXT } from "@/modules/orders/schemas";
import { parseCsv, UTF8_BOM } from "@/lib/csv";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

const prisma = new PrismaClient();
const stamp = Date.now();

let adminId = "";
let userAId = "";
let partnerAId = "";
let userBId = "";
let partnerBId = "";
let prodASlug = "";
let prodAId = "";
let prodBSlug = "";
let prodBId = "";
let prodLowStockId = "";
let prodLowStockSlug = "";
let prodInactiveId = "";
let prodInactiveSlug = "";

beforeAll(async () => {
  const hash = await bcrypt.hash("TestPass#2026!", 4);

  const admin = await prisma.user.create({
    data: {
      email: `b8-admin-${stamp}@example.test`,
      passwordHash: hash,
      firstName: "Admin",
      lastName: "B8",
      role: "ADMIN",
      status: "ACTIVE",
    },
  });
  adminId = admin.id;

  const uA = await prisma.user.create({
    data: {
      email: `b8-pa-${stamp}@example.test`,
      passwordHash: hash,
      firstName: "Part",
      lastName: "A",
      role: "PARTNER",
      status: "ACTIVE",
    },
  });
  userAId = uA.id;

  const pA = await prisma.partner.create({
    data: {
      userId: uA.id,
      code: `B8PA${stamp}`,
      displayName: "Partenaire A Batch8",
      status: "ACTIVE",
    },
  });
  partnerAId = pA.id;
  await prisma.wallet.create({
    data: {
      partnerId: pA.id,
      availableBalance: 42.5,
      pendingBalance: 5,
      totalEarned: 120.75,
      totalWithdrawn: 73.25,
    },
  });

  const uB = await prisma.user.create({
    data: {
      email: `b8-pb-${stamp}@example.test`,
      passwordHash: hash,
      firstName: "Part",
      lastName: "B",
      role: "PARTNER",
      status: "ACTIVE",
    },
  });
  userBId = uB.id;

  const pB = await prisma.partner.create({
    data: {
      userId: uB.id,
      code: `B8PB${stamp}`,
      displayName: "Partenaire B Batch8",
      status: "ACTIVE",
    },
  });
  partnerBId = pB.id;

  prodASlug = `b8-prod-a-${stamp}`;
  const prodA = await prisma.product.create({
    data: {
      name: "منتج عربي A",
      slug: prodASlug,
      purchaseCost: 20,
      packagingCost: 1,
      deliveryCost: 7,
      sellingPrice: 60,
      stockQuantity: 100,
      status: "ACTIVE",
    },
  });
  prodAId = prodA.id;

  prodBSlug = `b8-prod-b-${stamp}`;
  const prodB = await prisma.product.create({
    data: {
      name: "Produit Secret Partner B",
      slug: prodBSlug,
      purchaseCost: 20,
      packagingCost: 1,
      deliveryCost: 7,
      sellingPrice: 60,
      stockQuantity: 50,
      status: "ACTIVE",
    },
  });
  prodBId = prodB.id;

  prodLowStockSlug = `b8-prod-low-${stamp}`;
  const prodLow = await prisma.product.create({
    data: {
      name: "Produit Stock 5",
      slug: prodLowStockSlug,
      purchaseCost: 20,
      packagingCost: 1,
      deliveryCost: 7,
      sellingPrice: 55,
      stockQuantity: 5,
      status: "ACTIVE",
    },
  });
  prodLowStockId = prodLow.id;

  prodInactiveSlug = `b8-prod-inact-${stamp}`;
  const prodInact = await prisma.product.create({
    data: {
      name: "Produit Inactif",
      slug: prodInactiveSlug,
      purchaseCost: 20,
      packagingCost: 1,
      deliveryCost: 7,
      sellingPrice: 55,
      stockQuantity: 20,
      status: "INACTIVE",
    },
  });
  prodInactiveId = prodInact.id;

  await prisma.partnerProduct.createMany({
    data: [
      { id: crypto.randomUUID(), partnerId: partnerAId, productId: prodAId, status: "ACTIVE" },
      { id: crypto.randomUUID(), partnerId: partnerAId, productId: prodLowStockId, status: "ACTIVE" },
      { id: crypto.randomUUID(), partnerId: partnerAId, productId: prodInactiveId, status: "ACTIVE" },
      { id: crypto.randomUUID(), partnerId: partnerBId, productId: prodBId, status: "ACTIVE" },
    ],
  });
});

afterAll(async () => {
  await prisma.orderStatusHistory.deleteMany({
    where: { order: { partnerId: { in: [partnerAId, partnerBId] } } },
  });
  await prisma.shipment.deleteMany({
    where: { order: { partnerId: { in: [partnerAId, partnerBId] } } },
  });
  await prisma.financialTransaction.deleteMany({
    where: { partnerId: { in: [partnerAId, partnerBId] } },
  });
  await prisma.notification.deleteMany({
    where: { userId: { in: [adminId, userAId, userBId] } },
  });
  await prisma.auditLog.deleteMany({
    where: { actorId: { in: [adminId, userAId, userBId] } },
  });
  await prisma.orderItem.deleteMany({
    where: { order: { partnerId: { in: [partnerAId, partnerBId] } } },
  });
  await prisma.order.deleteMany({
    where: { partnerId: { in: [partnerAId, partnerBId] } },
  });
  await prisma.customer.deleteMany({
    where: { ownerPartnerId: { in: [partnerAId, partnerBId] } },
  });
  await prisma.partnerProduct.deleteMany({
    where: { partnerId: { in: [partnerAId, partnerBId] } },
  });
  await prisma.product.deleteMany({
    where: { id: { in: [prodAId, prodBId, prodLowStockId, prodInactiveId] } },
  });
  await prisma.wallet.deleteMany({
    where: { partnerId: { in: [partnerAId, partnerBId] } },
  });
  await prisma.partner.deleteMany({
    where: { id: { in: [partnerAId, partnerBId] } },
  });
  await prisma.user.deleteMany({
    where: { id: { in: [adminId, userAId, userBId] } },
  });
  await prisma.$disconnect();
});

describe("Batch 8 — Real PostgreSQL Integration: Export, Import, Parity, Performance Periods", () => {
  it("exports all filtered partner orders across pages with BOM, Arabic, formula escape, and zero leaks", async () => {
    // Create 22 orders for Partner A (> 1 page of 20) and 2 for Partner B
    for (let i = 0; i < 22; i += 1) {
      const o = await createOrder(
        {
          productId: prodAId,
          quantity: 1,
          sellingPrice: 60,
          customerFullName: i === 0 ? "=HYPERLINK(\"http://evil\",\"click\")" : `حريف ${i}`,
          phone: `21${String(100000 + i).slice(-6)}`,
          governorate: "Tunis",
          city: "+Marsa",
          address: `10 rue Test ${i}`,
          notes: "",
          confirmationMethod: "PARTNER",
          confirmed: "on",
        },
        { partnerId: partnerAId, actorId: userAId },
      );
      if (i === 1) {
        await prisma.order.update({
          where: { id: o.id },
          data: { createdAt: new Date("2026-04-09T23:30:00.000Z") }, // 2026-04-10 00:30 Africa/Tunis
        });
      }
      if (i === 2) {
        await prisma.order.update({
          where: { id: o.id },
          data: { createdAt: new Date("2026-04-10T23:30:00.000Z") }, // 2026-04-11 00:30 Africa/Tunis
        });
      }
    }

    await createOrder(
      {
        productId: prodBId,
        quantity: 1,
        sellingPrice: 60,
        customerFullName: "Secret Customer B",
        phone: "29998877",
        governorate: "Sfax",
        city: "Sfax",
        address: "1 rue B",
        notes: "",
        confirmationMethod: "PARTNER",
        confirmed: "on",
      },
      { partnerId: partnerBId, actorId: userBId },
    );

    const csv = await exportPartnerOrdersCsv(partnerAId, {}, "ar");
    expect(csv.startsWith(UTF8_BOM)).toBe(true);
    expect(csv).not.toContain("Secret Customer B");
    expect(csv).not.toContain("platformShare");
    expect(csv).not.toContain("purchaseCost");

    const parsed = parseCsv(csv);
    expect(parsed.delimiter).toBe(";");
    expect(parsed.rows).toHaveLength(22);

    // Formula neutralization check
    const evilRow = parsed.rows.find((r) => r.fields[2].includes("HYPERLINK"));
    expect(evilRow?.fields[2].startsWith("'=")).toBe(true);
    expect(evilRow?.fields[5]).toBe("'+Marsa");

    // Date filter in Africa/Tunis (includes 2026-04-09T23:30Z = 2026-04-10 00:30 Tunis, excludes 2026-04-10T23:30Z)
    const filteredCsv = await exportPartnerOrdersCsv(
      partnerAId,
      { from: "2026-04-10", to: "2026-04-10" },
      "fr",
    );
    const filteredParsed = parseCsv(filteredCsv);
    expect(filteredParsed.rows).toHaveLength(1);
    expect(filteredParsed.rows[0].fields[2]).toBe("حريف 1");

    const pagedList = await listPartnerOrders(partnerAId, {
      from: "2026-04-10",
      to: "2026-04-10",
      page: 1,
    });
    expect(pagedList.total).toBe(1);
  });

  it("enforces read-only preview, cumulative stock, all validation rules, and duplicate flags", async () => {
    const ordersBefore = await prisma.order.count({ where: { partnerId: partnerAId } });
    const stockBefore = (await prisma.product.findUniqueOrThrow({ where: { id: prodLowStockId } })).stockQuantity;

    // Seed 1 cancelled order (should NOT count as duplicate) & 1 active recent order on 22556677
    const cancelledOrder = await createOrder(
      {
        productId: prodAId,
        quantity: 1,
        sellingPrice: 60,
        customerFullName: "Client Annule",
        phone: "22110099",
        governorate: "Tunis",
        city: "Bardo",
        address: "5 rue Annulee",
        notes: "",
        confirmationMethod: "PARTNER",
        confirmed: "on",
      },
      { partnerId: partnerAId, actorId: userAId },
    );
    await changeOrderStatus({
      orderId: cancelledOrder.id,
      to: "CANCELLED",
      reason: "test",
      actorId: adminId,
      role: "ADMIN",
    });
    const activeRecent = await createOrder(
      {
        productId: prodAId,
        quantity: 1,
        sellingPrice: 60,
        customerFullName: "Client Recent",
        phone: "22556677",
        governorate: "Tunis",
        city: "Menzah",
        address: "5 rue Recente",
        notes: "",
        confirmationMethod: "PARTNER",
        confirmed: "on",
      },
      { partnerId: partnerAId, actorId: userAId },
    );

    const csv = [
      "reference_produit;quantite;prix_vente;nom_client;telephone;gouvernorat;ville;adresse;notes",
      // 1: valid custom price, cancelled earlier so NOT duplicate
      `${prodASlug};1;65;سالم بن عمر;+216 22 110 099;beja;Beja Nord;10 Avenue Habib Bourguiba;note ok`,
      // 2: cumulative stock OK (3 out of 5)
      `${prodLowStockSlug};3;;Amina Trabelsi;23112233;Tunis;Carthage;20 rue Carthage;`,
      // 3: cumulative stock exceeds remaining (3 > 2 left) -> ERROR
      `${prodLowStockSlug};3;;Mehdi Ben;23445566;Sousse;Kantaoui;15 rue Mer;`,
      // 4: uses remaining 2 after invalid row 3 didn't consume stock -> VALID!
      `${prodLowStockSlug};2;;Nour Houda;23778899;Nabeul;Hammamet;18 rue Jasmin;`,
      // 5: Partner B product refused
      `${prodBSlug};1;;Client Other;24112233;Tunis;Tunis;10 rue X;`,
      // 6: Inactive product refused
      `${prodInactiveSlug};1;;Client Inact;24223344;Tunis;Tunis;10 rue Y;`,
      // 7: Contribution too low + invalid phone + invalid gov + invalid name + short addr
      `${prodASlug};1;29;AB;1234;Paris;;123;`,
      // 8: In-file duplicate of row 1
      `${prodASlug};1;65;سالم بن عمر;22110099;Béja;Beja Nord;10 Avenue Habib Bourguiba;`,
      // 9: Recent DB duplicate (phone 22556677)
      `${prodASlug};1;;Client Recent;22556677;Tunis;Menzah;5 rue Recente;`,
    ].join("\r\n");

    const preview = await previewPartnerOrderImport(partnerAId, csv, "ar");
    expect(preview.ok).toBe(true);
    if (!preview.ok) return;

    expect(preview.rows).toHaveLength(9);
    expect(preview.rows[0].valid).toBe(true);
    expect(preview.rows[0].isDuplicate).toBe(false);
    expect(preview.rows[0].defaultSelected).toBe(true);
    expect(preview.rows[0].normalizedGovernorate).toBe("Béja");
    expect(preview.rows[0].normalizedPhone).toBe("22110099");

    // Cumulative stock behavior
    expect(preview.rows[1].valid).toBe(true);
    expect(preview.rows[2].valid).toBe(false);
    expect(preview.rows[2].errors[0]).toContain("2");
    expect(preview.rows[3].valid).toBe(true);

    // Other partner product & inactive product errors
    expect(preview.rows[4].valid).toBe(false);
    expect(preview.rows[4].errors.some((e) => e.includes("المنتج غير موجود") || e.includes("غير مسند"))).toBe(true);
    expect(preview.rows[5].valid).toBe(false);

    // Multiple field errors + minAllowed price included for contribution error
    expect(preview.rows[6].valid).toBe(false);
    expect(preview.rows[6].errors.length).toBeGreaterThanOrEqual(4);

    // Duplicates flagged & unchecked by default
    expect(preview.rows[7].valid).toBe(true);
    expect(preview.rows[7].isDuplicate).toBe(true);
    expect(preview.rows[7].defaultSelected).toBe(false);
    expect(preview.rows[8].valid).toBe(true);
    expect(preview.rows[8].isDuplicate).toBe(true);
    expect(preview.rows[8].defaultSelected).toBe(false);
    expect(preview.rows[8].duplicateWarnings[0]).toContain(String(activeRecent.orderNumber));

    // Assigned products CSV includes Partner A products only
    const assignedCsv = await buildPartnerAssignedProductsCsv(partnerAId);
    expect(assignedCsv).toContain(prodASlug);
    expect(assignedCsv).not.toContain(prodBSlug);

    // Verify ZERO DB writes happened during preview!
    const ordersAfter = await prisma.order.count({ where: { partnerId: partnerAId } });
    const stockAfter = (await prisma.product.findUniqueOrThrow({ where: { id: prodLowStockId } })).stockQuantity;
    expect(ordersAfter).toBe(ordersBefore + 2); // only the 2 setup orders above
    expect(stockAfter).toBe(stockBefore);
  });

  it("enforces exact manual vs CSV parity, blocks double-submit duplicates, checks rate limit, and times 50-row import", async () => {
    // 1. Parity test: identical manual order vs CSV imported order
    const manualOrder = await createOrder(
      {
        productId: prodAId,
        quantity: 2,
        sellingPrice: 58,
        customerFullName: "Parity Client",
        phone: "26111111",
        governorate: "Nabeul",
        city: "Nabeul",
        address: "11 rue Parite",
        notes: "meme note",
        confirmationMethod: "PARTNER",
        confirmed: "on",
      },
      { partnerId: partnerAId, actorId: userAId },
    );

    const commitRes = await commitPartnerOrderImportChunk({
      partnerId: partnerAId,
      actorId: userAId,
      confirmationAccepted: true,
      confirmationText: CONFIRMATION_TEXT,
      locale: "fr",
      rows: [
        {
          rowNumber: 1,
          productRef: prodASlug,
          quantityRaw: "2",
          sellingPriceRaw: "58",
          customerFullName: "Parity Client",
          phoneRaw: "26111112",
          governorateRaw: "nabeul",
          city: "Nabeul",
          address: "11 rue Parite",
          notes: "meme note",
          allowDuplicate: false,
        },
        // Invalid product row should fail without aborting valid row 1
        {
          rowNumber: 2,
          productRef: prodBSlug,
          quantityRaw: "1",
          sellingPriceRaw: "",
          customerFullName: "Forbidden Prod",
          phoneRaw: "26111113",
          governorateRaw: "Tunis",
          city: "Tunis",
          address: "12 rue X",
          notes: "",
          allowDuplicate: false,
        },
      ],
    });

    expect(commitRes.ok).toBe(true);
    if (!commitRes.ok) return;
    expect(commitRes.created).toHaveLength(1);
    expect(commitRes.failed).toHaveLength(1);

    const csvOrder = await prisma.order.findUniqueOrThrow({
      where: { id: commitRes.created[0].orderId },
      include: { statusHistory: true },
    });

    expect(csvOrder.unitSellingPrice.toString()).toBe(manualOrder.unitSellingPrice.toString());
    expect(csvOrder.productCost.toString()).toBe(manualOrder.productCost.toString());
    expect(csvOrder.packagingCost.toString()).toBe(manualOrder.packagingCost.toString());
    expect(csvOrder.deliveryCost.toString()).toBe(manualOrder.deliveryCost.toString());
    expect(csvOrder.contribution.toString()).toBe(manualOrder.contribution.toString());
    expect(csvOrder.commissionType).toBe(manualOrder.commissionType);
    expect(csvOrder.commissionValue.toString()).toBe(manualOrder.commissionValue.toString());
    expect(csvOrder.commissionSource).toBe(manualOrder.commissionSource);
    expect(csvOrder.partnerEarning.toString()).toBe(manualOrder.partnerEarning.toString());
    expect(csvOrder.platformShare.toString()).toBe(manualOrder.platformShare.toString());
    expect(csvOrder.grossPartnerEarning?.toString()).toBe(manualOrder.grossPartnerEarning?.toString());
    expect(csvOrder.netPartnerEarning?.toString()).toBe(manualOrder.netPartnerEarning?.toString());
    expect(csvOrder.returnFeePartnerShare?.toString()).toBe(manualOrder.returnFeePartnerShare?.toString());
    expect(csvOrder.confirmationMethod).toBe("PARTNER");
    expect(csvOrder.status).toBe("CONFIRMED");
    expect(csvOrder.finalSnapshot).not.toBeNull();
    expect(csvOrder.statusHistory[0]?.newStatus).toBe("CONFIRMED");

    // 2. Double-submit re-check: re-submitting row 1 (allowDuplicate=false) must NOT create a duplicate!
    const doubleSubmitRes = await commitPartnerOrderImportChunk({
      partnerId: partnerAId,
      actorId: userAId,
      confirmationAccepted: true,
      confirmationText: CONFIRMATION_TEXT,
      locale: "fr",
      rows: [
        {
          rowNumber: 1,
          productRef: prodASlug,
          quantityRaw: "2",
          sellingPriceRaw: "58",
          customerFullName: "Parity Client",
          phoneRaw: "26111112",
          governorateRaw: "Nabeul",
          city: "Nabeul",
          address: "11 rue Parite",
          notes: "meme note",
          allowDuplicate: false,
        },
      ],
    });
    expect(doubleSubmitRes.ok).toBe(true);
    if (doubleSubmitRes.ok) {
      expect(doubleSubmitRes.created).toHaveLength(0);
      expect(doubleSubmitRes.failed).toHaveLength(1);
    }

    // 3. Performance period filtering + global wallet parity
    const unfilteredPerf = await getPartnerPerformanceData(partnerAId);
    const allPeriodPerf = await getPartnerPerformanceData(partnerAId, {});
    expect(allPeriodPerf.orders).toEqual(unfilteredPerf.orders);
    expect(allPeriodPerf.commercial).toEqual(unfilteredPerf.commercial);
    expect(allPeriodPerf.productPerformances).toEqual(unfilteredPerf.productPerformances);

    const tunisFilteredPerf = await getPartnerPerformanceData(partnerAId, {
      from: "2026-04-10",
      to: "2026-04-10",
    });
    expect(tunisFilteredPerf.orders.total).toBe(1);
    expect(tunisFilteredPerf.wallet.totalEarned).toBe(120.75);
    expect(tunisFilteredPerf.wallet.availableBalance).toBe(42.5);

    // 4. Rate limit check for ORDER_CSV_IMPORT
    const rlKey = `int-rl-${stamp}`;
    for (let i = 0; i < RATE_LIMITS.ORDER_CSV_IMPORT.limit; i += 1) {
      const d = await checkRateLimit("ORDER_CSV_IMPORT", rlKey);
      expect(d.allowed).toBe(true);
    }
    const blocked = await checkRateLimit("ORDER_CSV_IMPORT", rlKey);
    expect(blocked.allowed).toBe(false);

    // 5. Timed 50-row import in chunks of 10 against real local PostgreSQL
    const fiftyRows = Array.from({ length: 50 }, (_, idx) => ({
      rowNumber: idx + 1,
      productRef: prodASlug,
      quantityRaw: "1",
      sellingPriceRaw: "",
      customerFullName: `Batch50 Client ${idx + 1}`,
      phoneRaw: `55${String(100000 + idx).slice(-6)}`,
      governorateRaw: "Ariana",
      city: "Ariana",
      address: `${idx + 1} rue Benchmark`,
      notes: "",
      allowDuplicate: false,
    }));

    const t0 = Date.now();
    let created50 = 0;
    for (let i = 0; i < fiftyRows.length; i += 10) {
      const res = await commitPartnerOrderImportChunk({
        partnerId: partnerAId,
        actorId: userAId,
        confirmationAccepted: true,
        confirmationText: CONFIRMATION_TEXT,
        locale: "fr",
        rows: fiftyRows.slice(i, i + 10),
      });
      expect(res.ok).toBe(true);
      if (res.ok) created50 += res.created.length;
    }
    const elapsedMs = Date.now() - t0;
    console.log(`[BENCHMARK_50_CSV_IMPORT] created=${created50} elapsedMs=${elapsedMs}`);
    expect(created50).toBe(50);
  }, 30000);
});
