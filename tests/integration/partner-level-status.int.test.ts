import crypto from "node:crypto";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { createOrder } from "@/modules/orders/create";
import { changeOrderStatus } from "@/modules/orders/status";
import {
  getPartnerLevelStatus,
  getPartnersPerformanceOverview,
} from "@/modules/finance/performance-service";

const prisma = new PrismaClient();
const stamp = Date.now();

let adminId = "";
let userAId = "";
let partnerAId = "";
let userBId = "";
let partnerBId = "";
let productId = "";
let level1Id = "";
let level2Id = "";

async function createAndDeliverOrder(opts: {
  partnerId: string;
  actorId: string;
  idx: number;
  deliver?: boolean;
}) {
  const order = await createOrder(
    {
      productId,
      quantity: 1,
      sellingPrice: 60,
      customerFullName: `Lvl Client ${opts.idx}`,
      phone: `44${String(100000 + opts.idx).slice(-6)}`,
      governorate: "Tunis",
      city: "Ariana",
      address: `${opts.idx} rue Test`,
      notes: "",
      confirmed: "on",
    } as never,
    { partnerId: opts.partnerId, actorId: opts.actorId },
  );
  if (opts.deliver) {
    for (const hop of ["VALIDATED", "PREPARING", "PACKAGED", "SHIPPED"] as const) {
      await changeOrderStatus({
        orderId: order.id,
        to: hop,
        actorId: adminId,
        role: "ADMIN",
      });
    }
    await prisma.shipment.update({
      where: { orderId: order.id },
      data: { trackingNumber: `TRK-LVL-${order.orderNumber}` },
    });
    await changeOrderStatus({
      orderId: order.id,
      to: "IN_DELIVERY",
      actorId: adminId,
      role: "ADMIN",
    });
    await changeOrderStatus({
      orderId: order.id,
      to: "DELIVERED",
      actorId: adminId,
      role: "ADMIN",
    });
  }
  return order;
}

beforeAll(async () => {
  const hash = bcrypt.hashSync(crypto.randomBytes(16).toString("base64url"), 4);

  const admin = await prisma.user.create({
    data: {
      email: `lvl-admin-${stamp}@example.test`,
      passwordHash: hash,
      firstName: "Lvl",
      lastName: "Admin",
      role: "ADMIN",
    },
  });
  adminId = admin.id;

  const userA = await prisma.user.create({
    data: {
      email: `lvl-pa-${stamp}@example.test`,
      passwordHash: hash,
      firstName: "Partner",
      lastName: "Alpha",
      role: "PARTNER",
    },
  });
  userAId = userA.id;
  const partnerA = await prisma.partner.create({
    data: { userId: userA.id, code: `LVA${stamp}`, displayName: "Partner Alpha" },
  });
  partnerAId = partnerA.id;

  const userB = await prisma.user.create({
    data: {
      email: `lvl-pb-${stamp}@example.test`,
      passwordHash: hash,
      firstName: "Partner",
      lastName: "Beta",
      role: "PARTNER",
    },
  });
  userBId = userB.id;
  const partnerB = await prisma.partner.create({
    data: {
      userId: userB.id,
      code: `LVB${stamp}`,
      displayName: "Partner Beta",
      invitedByUserId: userA.id,
    },
  });
  partnerBId = partnerB.id;

  const product = await prisma.product.create({
    data: {
      name: `Lvl Product ${stamp}`,
      slug: `lvl-product-${stamp}`,
      purchaseCost: 20,
      packagingCost: 1,
      deliveryCost: 7,
      sellingPrice: 60,
      stockQuantity: 200,
      status: "ACTIVE",
    },
  });
  productId = product.id;

  await prisma.partnerProduct.create({ data: { partnerId: partnerAId, productId } });
  await prisma.partnerProduct.create({ data: { partnerId: partnerBId, productId } });

  const lvl1 = await prisma.performanceLevel.create({
    data: {
      name: `NiveauTest1_${stamp}`,
      sharePercentage: 40,
      sortOrder: 901,
      isActive: true,
      criteria: {
        minDeliveredOrders: 1,
        minDeliveryRate: 50,
        minConfirmationRate: 50,
        maxReturnRate: 50,
        minTurnover: 0,
        minActiveReferrals: 0,
        nameAr: "مستوى 1",
        nameEn: "Tier 1",
      },
    },
  });
  level1Id = lvl1.id;

  const lvl2 = await prisma.performanceLevel.create({
    data: {
      name: `NiveauTest2_${stamp}`,
      sharePercentage: 50,
      sortOrder: 902,
      isActive: true,
      criteria: {
        minDeliveredOrders: 2,
        minDeliveryRate: 50,
        minConfirmationRate: 50,
        maxReturnRate: 50,
        minTurnover: 100,
        minActiveReferrals: 1,
        nameAr: "مستوى 2",
        nameEn: "Tier 2",
      },
    },
  });
  level2Id = lvl2.id;
});

afterAll(async () => {
  await prisma.financialTransaction.deleteMany({
    where: { partnerId: { in: [partnerAId, partnerBId] } },
  });
  await prisma.wallet.deleteMany({
    where: { partnerId: { in: [partnerAId, partnerBId] } },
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
  await prisma.product.delete({ where: { id: productId } }).catch(() => {});
  await prisma.partner.deleteMany({ where: { id: { in: [partnerAId, partnerBId] } } });
  await prisma.performanceLevel.deleteMany({
    where: { id: { in: [level1Id, level2Id] } },
  });
  await prisma.user.deleteMany({
    where: { id: { in: [adminId, userAId, userBId] } },
  });
  await prisma.$disconnect();
});

describe("Batch 7 — getPartnerLevelStatus integration (strict parity & isolation)", () => {
  it("handles no-level, intermediate, custom override, max-level, and matches admin overview without leaking other partners", async () => {
    // Partner B delivers 2 orders -> counts as 1 active referral for Partner A,
    // but Partner A's own delivered orders remain 0!
    await createAndDeliverOrder({ partnerId: partnerBId, actorId: userBId, idx: 1, deliver: true });
    await createAndDeliverOrder({ partnerId: partnerBId, actorId: userBId, idx: 2, deliver: true });

    const sInitial = await getPartnerLevelStatus(partnerAId);
    expect(sInitial).not.toBeNull();
    expect(sInitial!.overview.currentLevel).toBeNull();
    expect(sInitial!.overview.metrics.deliveredOrders).toBe(0);
    expect(sInitial!.overview.metrics.activeReferrals).toBe(1);
    expect(sInitial!.effectiveRate.source).toBe("GLOBAL");
    expect(sInitial!.hasProductOverrides).toBe(false);
    expect(sInitial!.isMaxLevel).toBe(false);
    expect(sInitial!.pendingValidation).toBe(false);

    // Partner A delivers 2 orders -> qualifies for Niveau 1 and Niveau 2 while assigned Niveau 1
    await prisma.partner.update({
      where: { id: partnerAId },
      data: { performanceLevelId: level1Id },
    });
    await createAndDeliverOrder({ partnerId: partnerAId, actorId: userAId, idx: 3, deliver: true });
    await createAndDeliverOrder({ partnerId: partnerAId, actorId: userAId, idx: 4, deliver: true });

    const sIntermediate = await getPartnerLevelStatus(partnerAId);
    expect(sIntermediate!.overview.currentLevel?.id).toBe(level1Id);
    expect(sIntermediate!.effectiveRate).toEqual({
      type: "PERCENTAGE",
      rate: 40,
      source: "PERFORMANCE_LEVEL",
    });
    expect(sIntermediate!.overview.metrics.deliveredOrders).toBe(2);
    expect(sIntermediate!.overview.metrics.turnover).toBe(120);
    expect(sIntermediate!.pendingValidation).toBe(true);
    expect(sIntermediate!.isMaxLevel).toBe(false);

    // Verify exact parity with admin overview row
    const adminOverview = await getPartnersPerformanceOverview();
    const rowA = adminOverview.find((p) => p.id === partnerAId);
    expect(rowA).toBeDefined();
    expect(sIntermediate!.overview.metrics).toEqual(rowA!.metrics);
    expect(sIntermediate!.overview.nextLevel?.id).toBe(rowA!.nextLevel?.id);
    expect(sIntermediate!.overview.nextLevelProgress).toEqual(rowA!.nextLevelProgress);

    // Partner-specific commission override + product override
    await prisma.partner.update({
      where: { id: partnerAId },
      data: { defaultCommissionType: "PERCENTAGE", defaultCommissionValue: 35 },
    });
    await prisma.partnerProduct.updateMany({
      where: { partnerId: partnerAId, productId },
      data: { commissionType: "PERCENTAGE", commissionValue: 42 },
    });

    const sOverride = await getPartnerLevelStatus(partnerAId);
    expect(sOverride!.effectiveRate).toEqual({
      type: "PERCENTAGE",
      rate: 35,
      source: "PARTNER",
    });
    expect(sOverride!.hasProductOverrides).toBe(true);

    // Max level (sortOrder 902 = highest active in DB)
    const highestOther = await prisma.performanceLevel.findFirst({
      where: { isActive: true, sortOrder: { gt: 902 } },
    });
    if (!highestOther) {
      await prisma.partner.update({
        where: { id: partnerAId },
        data: { performanceLevelId: level2Id },
      });
      const sMax = await getPartnerLevelStatus(partnerAId);
      expect(sMax!.isMaxLevel).toBe(true);
      expect(sMax!.overview.nextLevel).toBeNull();
    }
  });
});
