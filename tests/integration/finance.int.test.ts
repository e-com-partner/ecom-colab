import crypto from "node:crypto";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { PrismaClient, type OrderStatus, type Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import { createOrder } from "@/modules/orders/create";
import { confirmServiceOrder } from "@/modules/confirmation/service";
import { getConfirmationPricing, updateConfirmationPricing } from "@/modules/confirmation/pricing";
import { changeOrderStatus } from "@/modules/orders/status";
import { bulkChangeStatus } from "@/modules/logistics/bulk";
import {
  applyReturnCostRule,
  createPartnerEarning,
  settleDueEarnings,
} from "@/modules/finance/ledger";
import { StatusError } from "@/modules/orders/status";
import {
  approveWithdrawal,
  getWithdrawableSummary,
  markWithdrawalUnderReview,
  payWithdrawal,
  rejectWithdrawal,
  requestWithdrawal,
  WithdrawalError,
} from "@/modules/finance/withdrawals";
import { deriveWalletBalances } from "@/modules/finance/rules";
import { SETTING_KEYS, type SettingKey } from "@/modules/settings/defaults";
import { getSetting, updateSetting } from "@/modules/settings/service";

const prisma = new PrismaClient();
const stamp = Date.now();

let adminId = "";
let partnerUserId = "";
let partnerId = "";
let productId = "";
let counter = 0;

const PIPELINE: OrderStatus[] = [
  "VALIDATED",
  "PREPARING",
  "PACKAGED",
  "SHIPPED",
  "IN_DELIVERY",
];

async function makeOrder() {
  counter++;
  return createOrder(
    {
      productId,
      quantity: 1,
      sellingPrice: 60,
      customerFullName: `Fin Test ${counter}`,
      phone: `33${String(2000000 + counter).slice(-6)}`,
      governorate: "Tunis",
      city: "Ariana",
      address: `${counter} rue de la Finance`,
      notes: "",
      confirmed: "on",
    } as never,
    { partnerId, actorId: partnerUserId },
  );
}

async function advance(orderId: string, statuses: OrderStatus[]) {
  for (const to of statuses) {
    if (to === "IN_DELIVERY") {
      await prisma.shipment.updateMany({
        where: { orderId, trackingNumber: null },
        data: { trackingNumber: `TRK-${orderId.slice(-6)}` },
      });
    }
    await changeOrderStatus({
      orderId,
      to,
      actorId: adminId,
      role: "ADMIN" as Role,
    });
  }
}

/** Order pushed all the way to DELIVERED → earning booked PENDING. */
async function deliver() {
  const order = await makeOrder();
  await advance(order.id, [...PIPELINE, "DELIVERED"]);
  return prisma.order.findUniqueOrThrow({ where: { id: order.id } });
}

/** Make an order's ledger entries immediately settleable. */
async function makeDue(orderId: string) {
  await prisma.financialTransaction.updateMany({
    where: { orderId },
    data: { availableAt: new Date(Date.now() - 60_000) },
  });
}

function walletOf() {
  return prisma.wallet.findUniqueOrThrow({ where: { partnerId } });
}

const dec = (value: unknown) => Number(value).toFixed(3);

/**
 * The suite pins the three finance settings it depends on (48h window, 100 DT
 * minimum, default return rule) and restores the developer's own values at the
 * end, so a locally tweaked setting can never make the run flaky.
 */
const pinnedSettings: { key: string; existed: boolean; value: unknown }[] = [];

async function pinSetting(key: SettingKey, value: unknown) {
  const row = await prisma.systemSetting.findUnique({ where: { key } });
  pinnedSettings.push({
    key,
    existed: Boolean(row),
    value: row?.value ?? null,
  });
  await updateSetting({
    key,
    value,
    actorId: adminId,
    reason: "Integration test baseline",
  });
}

async function restoreSettings() {
  for (const pinned of pinnedSettings) {
    if (pinned.existed) {
      await prisma.systemSetting.update({
        where: { key: pinned.key },
        data: { value: pinned.value as never },
      });
    } else {
      await prisma.systemSetting.deleteMany({ where: { key: pinned.key } });
    }
  }
  pinnedSettings.length = 0;
}

beforeAll(async () => {
  const hash = bcrypt.hashSync(crypto.randomBytes(16).toString("base64url"), 4);
  const admin = await prisma.user.create({
    data: {
      email: `fin-admin-${stamp}@example.test`,
      passwordHash: hash,
      firstName: "Fin",
      lastName: "Admin",
      role: "ADMIN",
    },
  });
  adminId = admin.id;

  const user = await prisma.user.create({
    data: {
      email: `fin-partner-${stamp}@example.test`,
      passwordHash: hash,
      firstName: "Fin",
      lastName: "Partner",
      role: "PARTNER",
    },
  });
  partnerUserId = user.id;

  const partner = await prisma.partner.create({
    data: {
      userId: user.id,
      code: `FN${stamp}`,
      displayName: "Finance Test Partner",
      defaultCommissionType: "PERCENTAGE",
      defaultCommissionValue: 60,
    },
  });
  partnerId = partner.id;

  const product = await prisma.product.create({
    data: {
      name: `Finance Product ${stamp}`,
      slug: `finance-product-${stamp}`,
      purchaseCost: 15,
      packagingCost: 1,
      deliveryCost: 5,
      sellingPrice: 50,
      stockQuantity: 500,
      lowStockThreshold: 5,
      status: "ACTIVE",
    },
  });
  productId = product.id;
  await prisma.partnerProduct.create({ data: { partnerId, productId } });

  await pinSetting(SETTING_KEYS.SETTLEMENT_PERIOD_HOURS, 48);
  await pinSetting(SETTING_KEYS.MIN_WITHDRAWAL_AMOUNT, 100);
  await pinSetting(SETTING_KEYS.RETURN_COST_RULE, "REVERSE_PENDING_EARNING");
});

afterAll(async () => {
  await restoreSettings();
  await prisma.confirmationLiabilityRecovery.deleteMany({
    where: { liability: { partnerId } },
  });
  await prisma.confirmationLiability.deleteMany({ where: { partnerId } });
  await prisma.confirmationAgentLedger.deleteMany({ where: { partnerId } });
  await prisma.confirmationCallAttempt.deleteMany({
    where: { order: { partnerId } },
  });
  await prisma.notification.deleteMany({
    where: { userId: { in: [adminId, partnerUserId] } },
  });
  await prisma.financialTransaction.deleteMany({ where: { partnerId } });
  await prisma.withdrawal.deleteMany({ where: { partnerId } });
  await prisma.return.deleteMany({ where: { order: { partnerId } } });
  await prisma.order.deleteMany({ where: { partnerId } });
  await prisma.customer.deleteMany({ where: { ownerPartnerId: partnerId } });
  await prisma.partnerProduct.deleteMany({ where: { partnerId } });
  await prisma.wallet.deleteMany({ where: { partnerId } });
  await prisma.product.delete({ where: { id: productId } }).catch(() => {});
  await prisma.partner.delete({ where: { id: partnerId } }).catch(() => {});
  await prisma.user.deleteMany({
    where: { id: { in: [adminId, partnerUserId] } },
  });
  await prisma.$disconnect();
});

describe("partner earnings ledger", () => {
  it("books a PENDING earning on DELIVERED with a frozen settlement date", async () => {
    const order = await deliver();

    expect(order.earningStatus).toBe("PENDING");
    expect(order.deliveredAt).not.toBeNull();
    expect(order.settlementDueAt).not.toBeNull();

    const hours =
      (order.settlementDueAt!.getTime() - order.deliveredAt!.getTime()) / 3_600_000;
    const configured = await getSetting<number>(
      SETTING_KEYS.SETTLEMENT_PERIOD_HOURS,
    );
    expect(hours).toBeCloseTo(configured, 1);

    const entries = await prisma.financialTransaction.findMany({
      where: { orderId: order.id },
    });
    expect(entries).toHaveLength(1);
    expect(entries[0].type).toBe("PARTNER_EARNING");
    expect(entries[0].status).toBe("PENDING");
    expect(entries[0].availableAt?.getTime()).toBe(order.settlementDueAt!.getTime());
    expect(dec(entries[0].amount)).toBe(dec(order.partnerEarning));

    const wallet = await walletOf();
    expect(dec(wallet.pendingBalance)).toBe(dec(order.partnerEarning));
  });

  it("is idempotent: re-running the earning creation never duplicates money", async () => {
    const order = await prisma.order.findFirstOrThrow({
      where: { partnerId, earningStatus: "PENDING" },
      orderBy: { createdAt: "desc" },
    });
    await createPartnerEarning(prisma, order);
    await createPartnerEarning(prisma, order);

    const count = await prisma.financialTransaction.count({
      where: { orderId: order.id, type: "PARTNER_EARNING" },
    });
    expect(count).toBe(1);
  });

  it("settles only the entries whose frozen date has passed", async () => {
    const first = await deliver();
    const second = await deliver();
    await makeDue(first.id);

    // Scoped to this partner: the settlement engine also releases entries of
    // other partners, so only our own deltas are asserted.
    const before = await walletOf();
    await settleDueEarnings();

    const settled = await prisma.financialTransaction.findFirstOrThrow({
      where: { orderId: first.id },
    });
    const stillPending = await prisma.financialTransaction.findFirstOrThrow({
      where: { orderId: second.id },
    });
    expect(settled.status).toBe("AVAILABLE");
    expect(stillPending.status).toBe("PENDING");
    expect(
      (await prisma.order.findUniqueOrThrow({ where: { id: first.id } }))
        .earningStatus,
    ).toBe("AVAILABLE");

    const after = await walletOf();
    expect(dec(after.availableBalance)).toBe(
      (Number(before.availableBalance) + Number(first.partnerEarning)).toFixed(3),
    );
    expect(dec(after.pendingBalance)).toBe(
      (Number(before.pendingBalance) - Number(first.partnerEarning)).toFixed(3),
    );

    // Second run is a no-op: nothing of ours was left due.
    await settleDueEarnings();
    const unchanged = await walletOf();
    expect(dec(unchanged.availableBalance)).toBe(dec(after.availableBalance));
    expect(dec(unchanged.pendingBalance)).toBe(dec(after.pendingBalance));
  });

  it("keeps the wallet cache identical to the ledger (invariant)", async () => {
    const rows = await prisma.financialTransaction.findMany({
      where: { partnerId },
      select: { type: true, status: true, amount: true },
    });
    const derived = deriveWalletBalances(rows);
    const wallet = await walletOf();
    expect(dec(wallet.availableBalance)).toBe(derived.availableBalance.toFixed(3));
    expect(dec(wallet.pendingBalance)).toBe(derived.pendingBalance.toFixed(3));
    expect(dec(wallet.totalEarned)).toBe(derived.totalEarned.toFixed(3));
    expect(dec(wallet.totalWithdrawn)).toBe(derived.totalWithdrawn.toFixed(3));
  });
});

describe("return / refusal cost rules", () => {
  it("charges nothing when the order fails before delivery (default rule)", async () => {
    const order = await makeOrder();
    await advance(order.id, PIPELINE);
    await changeOrderStatus({
      orderId: order.id,
      to: "REFUSED",
      actorId: adminId,
      role: "ADMIN",
      reason: "Client absent",
    });

    const record = await prisma.return.findUniqueOrThrow({
      where: { orderId: order.id },
    });
    expect(record.kind).toBe("REFUSED");
    expect(dec(record.costCharged)).toBe("0.000");
    expect(
      await prisma.financialTransaction.count({ where: { orderId: order.id } }),
    ).toBe(0);
  });

  it("rejects DELIVERED -> RETURNED transitions while applyReturnCostRule still reverses a PENDING earning directly", async () => {
    const order = await deliver();
    await expect(
      changeOrderStatus({
        orderId: order.id,
        to: "RETURNED",
        actorId: adminId,
        role: "ADMIN",
        reason: "Produit non conforme",
      }),
    ).rejects.toThrow(StatusError);

    // Direct ledger reversal unit invariant remains sound if invoked on an existing PENDING earning
    await prisma.$transaction(async (tx) => {
      await applyReturnCostRule(tx, {
        id: order.id,
        partnerId: order.partnerId,
        deliveryCost: order.deliveryCost,
      });
    });

    const entries = await prisma.financialTransaction.findMany({
      where: { orderId: order.id },
      orderBy: { createdAt: "asc" },
    });
    expect(entries).toHaveLength(2);
    const reversal = entries.find((e) => e.type === "RETURN_COST")!;
    expect(dec(reversal.amount)).toBe(`-${dec(order.partnerEarning)}`);
    expect(reversal.status).toBe("PENDING");

    expect(
      (await prisma.order.findUniqueOrThrow({ where: { id: order.id } }))
        .earningStatus,
    ).toBe("REVERSED");

    const before = await walletOf();
    await makeDue(order.id);
    await settleDueEarnings();
    const after = await walletOf();
    expect(dec(after.availableBalance)).toBe(dec(before.availableBalance));
    expect(dec(after.pendingBalance)).toBe(dec(before.pendingBalance));
  });
});

describe("return cost rule variants (system setting)", () => {
  it("REVERSE_PLUS_DELIVERY charges the delivery cost immediately on pre-delivery return", async () => {
    await updateSetting({
      key: SETTING_KEYS.RETURN_COST_RULE,
      value: "REVERSE_PLUS_DELIVERY",
      actorId: adminId,
      reason: "Integration test REVERSE_PLUS_DELIVERY",
    });
    try {
      const availableBefore = Number((await walletOf()).availableBalance);
      const order = await makeOrder();
      await advance(order.id, PIPELINE);
      await changeOrderStatus({
        orderId: order.id,
        to: "RETURNED",
        actorId: adminId,
        role: "ADMIN",
        reason: "Retour transporteur",
      });

      const record = await prisma.return.findUniqueOrThrow({
        where: { orderId: order.id },
      });
      expect(dec(record.costCharged)).toBe(dec(order.deliveryCost));

      const delivery = await prisma.financialTransaction.findFirstOrThrow({
        where: { idempotencyKey: `return-delivery:${order.id}` },
      });
      expect(delivery.type).toBe("RETURN_COST");
      expect(delivery.status).toBe("AVAILABLE");
      expect(dec(delivery.amount)).toBe(`-${dec(order.deliveryCost)}`);

      const after = await walletOf();
      expect(dec(after.availableBalance)).toBe(
        (availableBefore - Number(order.deliveryCost)).toFixed(3),
      );
    } finally {
      await updateSetting({
        key: SETTING_KEYS.RETURN_COST_RULE,
        value: "REVERSE_PENDING_EARNING",
        actorId: adminId,
        reason: "Restore default return rule",
      });
    }
  });

  it("NO_COST leaves the return unpaid by the partner (platform absorbs it)", async () => {
    await updateSetting({
      key: SETTING_KEYS.RETURN_COST_RULE,
      value: "NO_COST",
      actorId: adminId,
      reason: "Integration test NO_COST",
    });
    try {
      const order = await makeOrder();
      await advance(order.id, PIPELINE);
      await changeOrderStatus({
        orderId: order.id,
        to: "RETURNED",
        actorId: adminId,
        role: "ADMIN",
        reason: "Geste commercial",
      });

      const record = await prisma.return.findUniqueOrThrow({
        where: { orderId: order.id },
      });
      expect(dec(record.costCharged)).toBe("0.000");
      expect(
        await prisma.financialTransaction.count({
          where: { orderId: order.id, type: "RETURN_COST" },
        }),
      ).toBe(0);
    } finally {
      await updateSetting({
        key: SETTING_KEYS.RETURN_COST_RULE,
        value: "REVERSE_PENDING_EARNING",
        actorId: adminId,
        reason: "Restore default return rule",
      });
    }
  });

  it("SHARED_4_DT splits 4 DT by partner commission ratio, allows negative balance covered by next earnings, ignores pre-shipment cancel, and never charges legacy orders", async () => {
    await updateSetting({
      key: SETTING_KEYS.RETURN_COST_RULE,
      value: "SHARED_4_DT",
      actorId: adminId,
      reason: "Integration test approved 4 DT shared return fee",
    });
    const prevCommission = await prisma.partner.findUniqueOrThrow({
      where: { id: partnerId },
      select: { defaultCommissionValue: true },
    });
    try {
      // Pin partner commission ratio at 30% -> 4.000 * 30% = 1.200 DT partner share (platform 2.800 DT)
      await prisma.partner.update({
        where: { id: partnerId },
        data: { defaultCommissionType: "PERCENTAGE", defaultCommissionValue: 30 },
      });

      // Reset available balance cleanly to 0.000 using a balancing withdrawal entry
      const startAvailable = Number((await walletOf()).availableBalance);
      if (startAvailable !== 0) {
        await prisma.financialTransaction.create({
          data: {
            partnerId,
            type: "ADJUSTMENT",
            amount: (-startAvailable).toFixed(3),
            status: "AVAILABLE",
            idempotencyKey: `reset-balance-shared4dt:${stamp}`,
            description: "Test balance isolation reset",
          },
        });
      }

      // 1) Phone cancellation before shipment costs 0 DT
      const cancelledOrder = await makeOrder();
      await changeOrderStatus({
        orderId: cancelledOrder.id,
        to: "CANCELLED",
        actorId: adminId,
        role: "ADMIN",
        reason: "Annulation téléphone avant expédition",
      });
      expect(
        await prisma.financialTransaction.count({
          where: { orderId: cancelledOrder.id, type: "RETURN_COST" },
        }),
      ).toBe(0);

      // 2) Legacy pre-go-live order (returnFeePolicy: null) returning after shipment costs 0 DT retroactively
      const legacyOrder = await makeOrder();
      await prisma.order.update({
        where: { id: legacyOrder.id },
        data: {
          returnFeePolicy: null,
          returnFeeTotal: null,
          returnFeePartnerShare: null,
        },
      });
      await advance(legacyOrder.id, PIPELINE);
      await changeOrderStatus({
        orderId: legacyOrder.id,
        to: "RETURNED",
        actorId: adminId,
        role: "ADMIN",
        reason: "Retour commande historique",
      });
      expect(
        await prisma.financialTransaction.count({
          where: { orderId: legacyOrder.id, type: "RETURN_COST" },
        }),
      ).toBe(0);

      // 3) New post-go-live order refused after leaving for delivery charges 1.200 DT -> negative balance -1.200 DT
      const refusedOrder = await makeOrder();
      expect(refusedOrder.returnFeePolicy).toBe("SHARED_4_DT");
      expect(dec(refusedOrder.returnFeeTotal)).toBe("4.000");
      expect(dec(refusedOrder.returnFeePartnerShare)).toBe("1.200");

      await advance(refusedOrder.id, PIPELINE);
      await changeOrderStatus({
        orderId: refusedOrder.id,
        to: "REFUSED",
        actorId: adminId,
        role: "ADMIN",
        reason: "Refus client après expédition",
      });

      const returnRecord = await prisma.return.findUniqueOrThrow({
        where: { orderId: refusedOrder.id },
      });
      expect(dec(returnRecord.costCharged)).toBe("1.200");
      expect(dec((await walletOf()).availableBalance)).toBe("-1.200");

      // 4) Next delivered + settled order automatically covers the -1.200 DT deficit
      const nextOrder = await deliver();
      const earningAmount = Number(nextOrder.partnerEarning);
      await makeDue(nextOrder.id);
      await settleDueEarnings();
      expect(dec((await walletOf()).availableBalance)).toBe(
        (earningAmount - 1.2).toFixed(3),
      );

      // 5) Shipped -> ON_HOLD -> CANCELLED charges 1.200 DT AND notifies partner of exact debit;
      //    Pre-shipment PREPARING -> ON_HOLD -> CANCELLED charges 0 DT and sends no EARNING debit notice.
      await prisma.notification.deleteMany({
        where: { userId: partnerUserId, type: "EARNING" },
      });
      const balBeforeHold = Number((await walletOf()).availableBalance);

      const preShipHoldOrder = await makeOrder();
      await advance(preShipHoldOrder.id, ["VALIDATED", "PREPARING"] as OrderStatus[]);
      await changeOrderStatus({
        orderId: preShipHoldOrder.id,
        to: "ON_HOLD",
        actorId: adminId,
        role: "ADMIN",
        reason: "Mise en attente avant expédition",
      });
      await changeOrderStatus({
        orderId: preShipHoldOrder.id,
        to: "CANCELLED",
        actorId: adminId,
        role: "ADMIN",
        reason: "Annulation avant expédition depuis ON_HOLD",
      });
      expect(
        await prisma.financialTransaction.count({
          where: { orderId: preShipHoldOrder.id, type: "RETURN_COST" },
        }),
      ).toBe(0);
      expect(Number((await walletOf()).availableBalance)).toBeCloseTo(balBeforeHold, 3);
      expect(
        await prisma.notification.count({
          where: { userId: partnerUserId, type: "EARNING" },
        }),
      ).toBe(0);

      const shippedHoldOrder = await makeOrder();
      await advance(shippedHoldOrder.id, PIPELINE);
      await changeOrderStatus({
        orderId: shippedHoldOrder.id,
        to: "ON_HOLD",
        actorId: adminId,
        role: "ADMIN",
        reason: "Mise en attente après expédition",
      });
      await changeOrderStatus({
        orderId: shippedHoldOrder.id,
        to: "CANCELLED",
        actorId: adminId,
        role: "ADMIN",
        reason: "Annulation après expédition depuis ON_HOLD",
      });
      expect(
        await prisma.financialTransaction.count({
          where: { orderId: shippedHoldOrder.id, type: "RETURN_COST" },
        }),
      ).toBe(1);
      expect(Number((await walletOf()).availableBalance)).toBeCloseTo(balBeforeHold - 1.2, 3);
      const debitNotices = await prisma.notification.findMany({
        where: { userId: partnerUserId, type: "EARNING" },
      });
      expect(debitNotices).toHaveLength(1);
      expect(debitNotices[0].body).toContain("1.200 DT");

      // 6) PLATFORM_SERVICE order confirmed at 1.000 DT then REFUSED after shipment:
      //    applies BOTH confirmation fee (1.000 DT) + dynamic partner share of 4 DT by ratio
      //    (never hardcoded 2.200 DT across ratios: 25% -> 1.000 + 1.000 = 2.000; 30% -> 1.000 + 1.200 = 2.200).
      const prevPricing = await getConfirmationPricing(prisma);
      await updateConfirmationPricing(adminId, {
        serviceFee: 1.0,
        agentEarning: 0.8,
        platformRevenue: 0.2,
        reason: "Test 1 DT confirmation + dynamic 4 DT return share",
      });
      try {
        for (const pct of [25, 30] as const) {
          await prisma.partner.update({
            where: { id: partnerId },
            data: { defaultCommissionValue: pct },
          });
          // Seed sufficient positive available balance before each case.
          const topUp = await deliver();
          await makeDue(topUp.id);
          await settleDueEarnings();
          const startBal = Number((await walletOf()).availableBalance);

          counter++;
          const platOrder = await createOrder(
            {
              productId,
              quantity: 1,
              sellingPrice: 60,
              customerFullName: `Plat Refused ${counter}`,
              phone: `33${String(2000000 + counter).slice(-6)}`,
              governorate: "Tunis",
              city: "Ariana",
              address: `${counter} rue Confirmation`,
              notes: "",
              confirmed: "on",
              confirmationMethod: "PLATFORM_SERVICE",
            } as never,
            { partnerId, actorId: partnerUserId },
          );
          await confirmServiceOrder(
            { orderId: platOrder.id },
            { id: adminId, role: "ADMIN" },
          );
          await advance(platOrder.id, PIPELINE);
          await changeOrderStatus({
            orderId: platOrder.id,
            to: "REFUSED",
            actorId: adminId,
            role: "ADMIN",
            reason: `Refus client avec confirmation plateforme (${pct}%)`,
          });

          const expectedShare = Number((4 * (pct / 100)).toFixed(3));
          const expectedTotal = Number((1 + expectedShare).toFixed(3));
          const liab = await prisma.confirmationLiability.findUniqueOrThrow({
            where: { orderId: platOrder.id },
          });
          expect(liab.decision).toBe("CUSTOMER_REFUSAL");
          expect(dec(liab.originalFee)).toBe("1.000");
          expect(Number((await walletOf()).availableBalance)).toBeCloseTo(
            startBal - expectedTotal,
            3,
          );
        }
      } finally {
        await updateConfirmationPricing(adminId, {
          serviceFee: Number(prevPricing.serviceFee),
          agentEarning: Number(prevPricing.agentEarning),
          platformRevenue: Number(prevPricing.platformRevenue),
          reason: "Restore confirmation pricing",
        });
      }

      // 7) Failed delivery attempt (DELIVERY_FAILED):
      //    requires mandatory reason, notifies partner with exact failure reason,
      //    charges 0 DT (no Return / no RETURN_COST ledger entry), stays in delivery flow for retry,
      //    and only applies the 4 DT split fee if later terminal REFUSED/RETURNED.
      const balBeforeAttempt = Number((await walletOf()).availableBalance);
      const retryOrder = await makeOrder();
      await advance(retryOrder.id, PIPELINE);

      await expect(
        changeOrderStatus({
          orderId: retryOrder.id,
          to: "DELIVERY_FAILED",
          actorId: adminId,
          role: "ADMIN",
          reason: "   ",
        }),
      ).rejects.toThrow(/motif/i);

      await prisma.notification.deleteMany({
        where: { userId: partnerUserId, type: "ORDER_STATUS" },
      });

      const failedAttempt = await changeOrderStatus({
        orderId: retryOrder.id,
        to: "DELIVERY_FAILED",
        actorId: adminId,
        role: "ADMIN",
        reason: "client ne répond pas",
      });
      expect(failedAttempt.status).toBe("DELIVERY_FAILED");
      expect(
        await prisma.financialTransaction.count({
          where: { orderId: retryOrder.id, type: "RETURN_COST" },
        }),
      ).toBe(0);
      expect(
        await prisma.return.findUnique({ where: { orderId: retryOrder.id } }),
      ).toBeNull();
      expect(Number((await walletOf()).availableBalance)).toBeCloseTo(balBeforeAttempt, 3);

      const failStatusNotices = await prisma.notification.findMany({
        where: {
          userId: partnerUserId,
          type: "ORDER_STATUS",
          link: `/mes-commandes/${retryOrder.id}`,
        },
        orderBy: { createdAt: "desc" },
      });
      expect(failStatusNotices.length).toBeGreaterThanOrEqual(1);
      expect(failStatusNotices.every((n) => n.title.includes("Échec de livraison"))).toBe(true);
      expect(failStatusNotices.every((n) => n.body.includes("client ne répond pas"))).toBe(true);

      // Verify AR partner preference persists native Arabic DELIVERY_FAILED notification too
      await prisma.systemSetting.upsert({
        where: { key: `user.language.${partnerUserId}` },
        create: {
          key: `user.language.${partnerUserId}`,
          value: "ar",
          category: "ui",
          description: "Langue test partenaire AR",
        },
        update: { value: "ar" },
      });
      try {
        const arOrder = await makeOrder();
        await advance(arOrder.id, PIPELINE);
        await prisma.notification.deleteMany({
          where: { userId: partnerUserId, type: "ORDER_STATUS", link: `/mes-commandes/${arOrder.id}` },
        });
        await changeOrderStatus({
          orderId: arOrder.id,
          to: "DELIVERY_FAILED",
          actorId: adminId,
          role: "ADMIN",
          reason: "الحريف لا يرد",
        });
        const arNotices = await prisma.notification.findMany({
          where: { userId: partnerUserId, type: "ORDER_STATUS", link: `/mes-commandes/${arOrder.id}` },
        });
        expect(arNotices.length).toBeGreaterThanOrEqual(1);
        expect(arNotices.every((n) => n.title.includes("فشل التوصيل"))).toBe(true);
        expect(arNotices.every((n) => n.body.includes("بدون أي رسوم") || n.body.includes("أي رسوم إرجاع"))).toBe(true);
        expect(arNotices.every((n) => n.body.includes("الحريف لا يرد"))).toBe(true);
      } finally {
        await prisma.systemSetting.deleteMany({
          where: { key: `user.language.${partnerUserId}` },
        });
      }

      // Server-side bulk action MUST refuse DELIVERY_FAILED -> DELIVERED (single-order only) with 0 gains created,
      // while allowing DELIVERY_FAILED -> IN_DELIVERY bulk retry.
      const bulkDeliverRefused = await bulkChangeStatus({
        orderIds: [retryOrder.id],
        to: "DELIVERED",
        actorId: adminId,
        role: "ADMIN",
      });
      expect(bulkDeliverRefused.applied).toBe(0);
      expect(bulkDeliverRefused.failed).toHaveLength(1);
      expect(bulkDeliverRefused.failed[0].orderId).toBe(retryOrder.id);
      const stillFailedOrder = await prisma.order.findUniqueOrThrow({ where: { id: retryOrder.id } });
      expect(stillFailedOrder.status).toBe("DELIVERY_FAILED");
      expect(stillFailedOrder.deliveredAt).toBeNull();
      expect(
        await prisma.financialTransaction.count({
          where: { orderId: retryOrder.id, type: "PARTNER_EARNING" },
        }),
      ).toBe(0);

      // Retrying delivery via bulk DELIVERY_FAILED -> IN_DELIVERY succeeds, then terminal REFUSED charges 1.200 DT
      const bulkRetry = await bulkChangeStatus({
        orderIds: [retryOrder.id],
        to: "IN_DELIVERY",
        actorId: adminId,
        role: "ADMIN",
      });
      expect(bulkRetry.applied).toBe(1);
      expect(bulkRetry.failed).toHaveLength(0);
      await changeOrderStatus({
        orderId: retryOrder.id,
        to: "REFUSED",
        actorId: adminId,
        role: "ADMIN",
        reason: "Refus définitif après deuxième tentative",
      });
      expect(
        await prisma.financialTransaction.count({
          where: { orderId: retryOrder.id, type: "RETURN_COST" },
        }),
      ).toBe(1);
      expect(Number((await walletOf()).availableBalance)).toBeCloseTo(balBeforeAttempt - 1.2, 3);

      // 8) Cancelling ON_HOLD pre-shipment restores stock (0 return fee),
      //    while cancelling ON_HOLD post-shipment (including after DELIVERY_FAILED)
      //    does NOT restock, records restocked: false in audit, and keeps return fees.
      const stockBeforePreHold = (await prisma.product.findUniqueOrThrow({ where: { id: productId } }))
        .stockQuantity;
      const preHoldOrder = await makeOrder();
      await advance(preHoldOrder.id, ["VALIDATED", "PREPARING"]);
      const stockAfterPreCreate = (await prisma.product.findUniqueOrThrow({ where: { id: productId } }))
        .stockQuantity;
      expect(stockAfterPreCreate).toBe(stockBeforePreHold - 1);

      await changeOrderStatus({
        orderId: preHoldOrder.id,
        to: "ON_HOLD",
        actorId: adminId,
        role: "ADMIN",
        reason: "Suspendue avant expédition",
      });
      await changeOrderStatus({
        orderId: preHoldOrder.id,
        to: "CANCELLED",
        actorId: adminId,
        role: "ADMIN",
        reason: "Annulée avant expédition",
      });
      const stockAfterPreCancel = (await prisma.product.findUniqueOrThrow({ where: { id: productId } }))
        .stockQuantity;
      expect(stockAfterPreCancel).toBe(stockBeforePreHold);
      const preCancelAudit = await prisma.auditLog.findFirstOrThrow({
        where: { entityId: preHoldOrder.id, action: "ORDER_STATUS_CHANGED" },
        orderBy: { createdAt: "desc" },
      });
      expect((preCancelAudit.after as { restocked?: boolean }).restocked).toBe(true);

      const postHoldFailedOrder = await makeOrder();
      await advance(postHoldFailedOrder.id, PIPELINE);
      await changeOrderStatus({
        orderId: postHoldFailedOrder.id,
        to: "DELIVERY_FAILED",
        actorId: adminId,
        role: "ADMIN",
        reason: "Client injoignable",
      });
      const stockBeforePostHoldCancel = (
        await prisma.product.findUniqueOrThrow({ where: { id: productId } })
      ).stockQuantity;
      const balBeforePostHoldCancel = Number((await walletOf()).availableBalance);

      await changeOrderStatus({
        orderId: postHoldFailedOrder.id,
        to: "ON_HOLD",
        actorId: adminId,
        role: "ADMIN",
        reason: "En attente suite échec",
      });
      await changeOrderStatus({
        orderId: postHoldFailedOrder.id,
        to: "CANCELLED",
        actorId: adminId,
        role: "ADMIN",
        reason: "Annulation post-échec de livraison",
      });
      const stockAfterPostHoldCancel = (
        await prisma.product.findUniqueOrThrow({ where: { id: productId } })
      ).stockQuantity;
      expect(stockAfterPostHoldCancel).toBe(stockBeforePostHoldCancel);
      const postCancelAudit = await prisma.auditLog.findFirstOrThrow({
        where: { entityId: postHoldFailedOrder.id, action: "ORDER_STATUS_CHANGED" },
        orderBy: { createdAt: "desc" },
      });
      expect((postCancelAudit.after as { restocked?: boolean }).restocked).toBe(false);
      expect(
        await prisma.financialTransaction.count({
          where: { orderId: postHoldFailedOrder.id, type: "RETURN_COST" },
        }),
      ).toBe(1);
      expect(Number((await walletOf()).availableBalance)).toBeCloseTo(
        balBeforePostHoldCancel - 1.2,
        3,
      );
    } finally {
      await prisma.partner.update({
        where: { id: partnerId },
        data: { defaultCommissionValue: prevCommission.defaultCommissionValue },
      });
      await updateSetting({
        key: SETTING_KEYS.RETURN_COST_RULE,
        value: "REVERSE_PENDING_EARNING",
        actorId: adminId,
        reason: "Restore default return rule",
      });
    }
  });
});

let firstWithdrawalId = "";
let availableAtStart = 0;

describe("withdrawal lifecycle (no funds locked before PAID)", () => {
  it("derives the drawable amount from the ledger and guards the request", async () => {
    // Seed a real available balance: 6 delivered orders settled immediately.
    for (let i = 0; i < 6; i++) {
      const order = await deliver();
      await makeDue(order.id);
    }
    await settleDueEarnings();

    const summary = await getWithdrawableSummary(partnerId);
    availableAtStart = Number(summary.wallet.availableBalance);
    expect(availableAtStart).toBeGreaterThanOrEqual(Number(summary.minAmount));
    expect(Number(summary.drawable)).toBe(availableAtStart);

    // Below the configured minimum → refused.
    await expect(
      requestWithdrawal({
        partnerId,
        amount: Number(summary.minAmount) - 1,
        paymentMethod: "BANK_TRANSFER",
        paymentAccount: "TN59 1000 6035 1000 4821",
        actorId: partnerUserId,
      }),
    ).rejects.toBeInstanceOf(WithdrawalError);

    // Above the available balance (pending earnings are not withdrawable).
    await expect(
      requestWithdrawal({
        partnerId,
        amount: availableAtStart + 50,
        paymentMethod: "BANK_TRANSFER",
        paymentAccount: "TN59 1000 6035 1000 4821",
        actorId: partnerUserId,
      }),
    ).rejects.toBeInstanceOf(WithdrawalError);

    const withdrawal = await requestWithdrawal({
      partnerId,
      amount: 100,
      paymentMethod: "BANK_TRANSFER",
      paymentAccount: "TN59 1000 6035 1000 4821",
      actorId: partnerUserId,
    });
    firstWithdrawalId = withdrawal.id;
    expect(withdrawal.status).toBe("REQUESTED");
    expect(dec(withdrawal.amount)).toBe("100.000");

    // No lock: requesting does not move the ledger.
    expect(dec((await walletOf()).availableBalance)).toBe(dec(availableAtStart));
    expect(
      await prisma.financialTransaction.count({
        where: { partnerId, type: "WITHDRAWAL" },
      }),
    ).toBe(0);

    // One active request at a time.
    await expect(
      requestWithdrawal({
        partnerId,
        amount: 100,
        paymentMethod: "CASH",
        paymentAccount: "Bureau partenaire",
        actorId: partnerUserId,
      }),
    ).rejects.toThrow(/déjà en cours/);

    // The drawable amount shrinks by the pending request.
    const after = await getWithdrawableSummary(partnerId);
    expect(Number(after.drawable)).toBeCloseTo(availableAtStart - 100, 3);
  });

  it("is operator-only and a motivated rejection leaves the ledger untouched", async () => {
    await expect(
      approveWithdrawal({
        withdrawalId: firstWithdrawalId,
        actorId: partnerUserId,
        role: "PARTNER",
      }),
    ).rejects.toBeInstanceOf(WithdrawalError);

    const reviewing = await markWithdrawalUnderReview({
      withdrawalId: firstWithdrawalId,
      actorId: adminId,
      role: "ADMIN",
    });
    expect(reviewing.status).toBe("UNDER_REVIEW");

    const rejected = await rejectWithdrawal({
      withdrawalId: firstWithdrawalId,
      actorId: adminId,
      role: "ADMIN",
      reason: "Coordonnées bancaires incomplètes",
    });
    expect(rejected.status).toBe("REJECTED");
    expect(rejected.rejectionReason).toBe("Coordonnées bancaires incomplètes");
    expect(rejected.reviewedById).toBe(adminId);

    // Nothing was locked, so nothing has to be released.
    expect(dec((await walletOf()).availableBalance)).toBe(dec(availableAtStart));
    expect(
      await prisma.financialTransaction.count({
        where: { partnerId, type: "WITHDRAWAL" },
      }),
    ).toBe(0);

    // The partner may request again now that no active request remains.
    const next = await requestWithdrawal({
      partnerId,
      amount: 100,
      paymentMethod: "BANK_TRANSFER",
      paymentAccount: "TN59 1000 6035 1000 4821",
      actorId: partnerUserId,
    });
    expect(next.status).toBe("REQUESTED");

    // APPROVED still does not touch the ledger…
    const approved = await approveWithdrawal({
      withdrawalId: next.id,
      actorId: adminId,
      role: "ADMIN",
    });
    expect(approved.status).toBe("APPROVED");
    expect(
      await prisma.financialTransaction.count({
        where: { partnerId, type: "WITHDRAWAL" },
      }),
    ).toBe(0);
    expect(dec((await walletOf()).availableBalance)).toBe(dec(availableAtStart));

    // …only PAID does, exactly once.
    const paid = await payWithdrawal({
      withdrawalId: next.id,
      actorId: adminId,
      role: "ADMIN",
      transactionReference: `TRX-${stamp}`,
    });
    expect(paid.status).toBe("PAID");
    expect(paid.paidAt).not.toBeNull();
    expect(paid.transactionReference).toBe(`TRX-${stamp}`);

    const debit = await prisma.financialTransaction.findFirstOrThrow({
      where: { withdrawalId: paid.id },
    });
    expect(debit.type).toBe("WITHDRAWAL");
    expect(dec(debit.amount)).toBe("-100.000");

    const wallet = await walletOf();
    expect(dec(wallet.availableBalance)).toBe(dec(availableAtStart - 100));
    expect(dec(wallet.totalWithdrawn)).toBe("100.000");

    // Double payment is impossible.
    await expect(
      payWithdrawal({
        withdrawalId: paid.id,
        actorId: adminId,
        role: "ADMIN",
        transactionReference: `TRX-${stamp}-DUP`,
      }),
    ).rejects.toBeInstanceOf(WithdrawalError);
    expect(
      await prisma.financialTransaction.count({ where: { withdrawalId: paid.id } }),
    ).toBe(1);

    // Wallet cache still equals the ledger projection.
    const rows = await prisma.financialTransaction.findMany({
      where: { partnerId },
      select: { type: true, status: true, amount: true },
    });
    const derived = deriveWalletBalances(rows);
    const fresh = await walletOf();
    expect(dec(fresh.availableBalance)).toBe(derived.availableBalance.toFixed(3));
    expect(dec(fresh.totalWithdrawn)).toBe(derived.totalWithdrawn.toFixed(3));
  });
});

describe("settlement cron endpoint", () => {
  it("rejects unauthenticated calls and settles idempotently when authorised", async () => {
    const { GET } = await import("@/app/api/cron/settle/route");
    const original = process.env.CRON_SECRET;
    process.env.CRON_SECRET = "test-cron-secret";

    try {
      const order = await deliver();
      await makeDue(order.id);

      const unauthorized = await GET(
        new Request("http://localhost/api/cron/settle"),
      );
      expect(unauthorized.status).toBe(401);

      const wrongKey = await GET(
        new Request("http://localhost/api/cron/settle?key=nope"),
      );
      expect(wrongKey.status).toBe(401);

      const ok = await GET(
        new Request("http://localhost/api/cron/settle?key=test-cron-secret"),
      );
      expect(ok.status).toBe(200);
      const body = (await ok.json()) as { ok: boolean; settled: number };
      expect(body.ok).toBe(true);
      // Other partners' due entries may exist in a live dev DB → at least ours.
      expect(body.settled).toBeGreaterThanOrEqual(1);
      const released = await prisma.financialTransaction.findFirstOrThrow({
        where: { orderId: order.id },
      });
      expect(released.status).toBe("AVAILABLE");

      const bearer = await GET(
        new Request("http://localhost/api/cron/settle", {
          headers: { authorization: "Bearer test-cron-secret" },
        }),
      );
      expect(bearer.status).toBe(200);
      const second = (await bearer.json()) as { settled: number };
      expect(second.settled).toBe(0); // nothing left to release
    } finally {
      if (original === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = original;
    }
  });

  it("returns 500 when CRON_SECRET is not configured", async () => {
    const { GET } = await import("@/app/api/cron/settle/route");
    const original = process.env.CRON_SECRET;
    delete process.env.CRON_SECRET;
    try {
      const response = await GET(
        new Request("http://localhost/api/cron/settle?key=anything"),
      );
      expect(response.status).toBe(500);
    } finally {
      if (original !== undefined) process.env.CRON_SECRET = original;
    }
  });
});
