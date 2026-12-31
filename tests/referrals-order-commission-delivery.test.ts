import { beforeEach, describe, expect, it, vi } from "vitest";
import Decimal from "decimal.js";
import { Prisma } from "@prisma/client";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: vi.fn(),
  },
}));

vi.mock("@/modules/audit/service", () => ({
  recordAudit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/modules/notifications/service", () => ({
  notifyPartnerAccount: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/modules/push/service", () => ({
  dispatchPartnerPushEvent: vi.fn().mockResolvedValue(undefined),
  dispatchAdminPushEvent: vi.fn().mockResolvedValue(undefined),
}));

import { prisma } from "@/lib/prisma";
import { changeOrderStatus } from "@/modules/orders/status";
import { settleDueEarnings } from "@/modules/finance/ledger";
import {
  approveReferralCommission,
  ensureOrderReferralCommission,
  payReferralCommission,
  ReferralCommissionError,
  type CommissionCalculationDetails,
} from "@/modules/finance/referral-commissions";

type MockTxCallback = (tx: Prisma.TransactionClient) => Promise<unknown>;

function createIntegratedEnv(overrides?: {
  partnerEarning?: Decimal;
  initialSnapshot?: unknown;
  finalSnapshot?: unknown;
  productCost?: Decimal | null;
  packagingCost?: Decimal | null;
  deliveryCost?: Decimal | null;
  referrerLevel?: number;
}) {
  const orderState = {
    id: "ord-deliv-1",
    orderNumber: 77001,
    partnerId: "partner-filleul",
    status: "IN_DELIVERY" as string,
    earningStatus: "NONE" as string,
    deliveredAt: null as Date | null,
    settlementDueAt: null as Date | null,
    cancelledAt: null as Date | null,
    returnedAt: null as Date | null,
    initialSnapshot:
      overrides && "initialSnapshot" in overrides ? overrides.initialSnapshot : { version: 1 },
    partnerConfirmedAt: new Date("2026-01-01T09:00:00Z"),
    finalSnapshot:
      overrides && "finalSnapshot" in overrides
        ? overrides.finalSnapshot
        : {
            version: 1,
            netRevenue: "120.000",
            productCost: "40.000",
            packagingCost: "2.000",
            deliveryCost: "7.000",
          },
    unitSellingPrice: new Decimal("120.000"),
    quantity: 1,
    productCost: overrides && "productCost" in overrides ? overrides.productCost : new Decimal("40.000"),
    packagingCost: overrides && "packagingCost" in overrides ? overrides.packagingCost : new Decimal("2.000"),
    deliveryCost: overrides && "deliveryCost" in overrides ? overrides.deliveryCost : new Decimal("7.000"),
    partnerEarning: overrides?.partnerEarning ?? new Decimal("21.300"),
    confirmationMethod: "PARTNER",
    confirmationFee: new Decimal("0.000"),
    grossPartnerEarning: null as Decimal | null,
    deliveryMethod: "PLATFORM",
    partner: { id: "partner-filleul", userId: "user-filleul" },
  };

  const attributionState = {
    id: "attr-1",
    referrerPartnerId: "partner-parrain",
    referredPartnerId: "partner-filleul",
    status: "PENDING_QUALIFICATION" as string,
    qualifyingOrderId: null as string | null,
    qualifiedAt: null as Date | null,
    referrerPartner: { id: "partner-parrain", status: "ACTIVE", code: "PR001" },
  };

  const commissions: Array<{
    id: string;
    attributionId: string;
    referrerPartnerId: string;
    orderId: string | null;
    amount: Prisma.Decimal;
    currency: string;
    status: string;
    idempotencyKey: string;
    calculationDetails: unknown;
    approvedAt: Date | null;
    approvedById: string | null;
    paidAt: Date | null;
    paidById: string | null;
    rejectionReason: string | null;
    createdAt: Date;
    updatedAt: Date;
  }> = [];

  const financialTransactions: Array<{
    id: string;
    partnerId: string;
    type: string;
    amount: Prisma.Decimal;
    status: string;
    idempotencyKey: string;
    orderId: string | null;
    withdrawalId: string | null;
    availableAt: Date | null;
    description: string | null;
    createdById: string | null;
  }> = [];

  const referrerLevel = overrides?.referrerLevel ?? 1;

  const mockDb = {
    order: {
      findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id: string } }) => {
        if (where.id !== orderState.id) return null;
        return { ...orderState };
      }),
      findUniqueOrThrow: vi.fn().mockImplementation(async ({ where }: { where: { id: string } }) => {
        if (where.id !== orderState.id) throw new Error("Not found");
        return { ...orderState, items: [], shipment: null };
      }),
      update: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        Object.assign(orderState, data);
        return { ...orderState };
      }),
      updateMany: vi.fn().mockImplementation(
        async ({
          where,
          data,
        }: {
          where: { id?: string | { in: string[] }; status?: string; earningStatus?: string };
          data: Record<string, unknown>;
        }) => {
          if (
            typeof where.id === "string" &&
            where.id === orderState.id &&
            (!where.status || where.status === orderState.status)
          ) {
            Object.assign(orderState, data);
            return { count: 1 };
          }
          if (
            where.id &&
            typeof where.id === "object" &&
            "in" in where.id &&
            where.id.in.includes(orderState.id) &&
            orderState.earningStatus === where.earningStatus
          ) {
            Object.assign(orderState, data);
            return { count: 1 };
          }
          return { count: 0 };
        },
      ),
      count: vi.fn().mockImplementation(async () => (orderState.status === "DELIVERED" ? 1 : 0)),
    },
    orderStatusHistory: { create: vi.fn().mockResolvedValue({ id: "osh-1" }) },
    shipment: { upsert: vi.fn().mockResolvedValue({ id: "sh-1" }) },
    systemSetting: {
      findUnique: vi.fn().mockResolvedValue(null),
    },
    referralAttribution: {
      findUnique: vi.fn().mockImplementation(
        async ({ where }: { where: { id?: string; referredPartnerId?: string } }) => {
          if (where.id && where.id === attributionState.id) return { ...attributionState };
          if (where.referredPartnerId && where.referredPartnerId === attributionState.referredPartnerId) {
            return { ...attributionState };
          }
          return null;
        },
      ),
      count: vi.fn().mockResolvedValue(referrerLevel === 2 ? 10 : 1),
      updateMany: vi.fn().mockImplementation(
        async ({
          where,
          data,
        }: {
          where: { id: string; status: string };
          data: Record<string, unknown>;
        }) => {
          if (where.id === attributionState.id && where.status === attributionState.status) {
            Object.assign(attributionState, data);
            return { count: 1 };
          }
          return { count: 0 };
        },
      ),
    },
    partner: {
      findUnique: vi.fn().mockResolvedValue({ referralLevel: referrerLevel }),
    },
    referralCommission: {
      findUnique: vi.fn().mockImplementation(
        async ({ where }: { where: { id?: string; idempotencyKey?: string } }) => {
          const hit = commissions.find(
            (c) =>
              (where.id && c.id === where.id) ||
              (where.idempotencyKey && c.idempotencyKey === where.idempotencyKey),
          );
          return hit ? { ...hit } : null;
        },
      ),
      findUniqueOrThrow: vi.fn().mockImplementation(async ({ where }: { where: { id: string } }) => {
        const hit = commissions.find((c) => c.id === where.id);
        if (!hit) throw new Error("Commission not found");
        return { ...hit };
      }),
      findFirst: vi.fn().mockImplementation(
        async ({ where }: { where: { attributionId?: string; orderId?: string } }) => {
          const hit = commissions.find(
            (c) => c.attributionId === where.attributionId && c.orderId === where.orderId,
          );
          return hit ? { ...hit } : null;
        },
      ),
      findMany: vi.fn().mockImplementation(
        async ({ where }: { where: { orderId?: { in: string[] }; status?: string } }) => {
          return commissions
            .filter(
              (c) =>
                (!where?.orderId?.in || (c.orderId && where.orderId.in.includes(c.orderId))) &&
                (!where?.status || c.status === where.status),
            )
            .map((c) => ({ ...c }));
        },
      ),
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        const collision = commissions.find(
          (c) =>
            c.idempotencyKey === data.idempotencyKey ||
            (data.orderId != null && c.attributionId === data.attributionId && c.orderId === data.orderId),
        );
        if (collision) {
          throw new Prisma.PrismaClientKnownRequestError("Unique constraint", {
            code: "P2002",
            clientVersion: "test",
          });
        }
        const row = {
          id: `comm-${commissions.length + 1}`,
          attributionId: String(data.attributionId),
          referrerPartnerId: String(data.referrerPartnerId),
          orderId: (data.orderId as string | null) ?? null,
          amount: data.amount as Prisma.Decimal,
          currency: String(data.currency ?? "TND"),
          status: String(data.status ?? "PENDING_VERIFICATION"),
          idempotencyKey: String(data.idempotencyKey),
          calculationDetails: data.calculationDetails ?? null,
          approvedAt: null,
          approvedById: null,
          paidAt: null,
          paidById: null,
          rejectionReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        commissions.push(row);
        return { ...row };
      }),
      updateMany: vi.fn().mockImplementation(
        async ({
          where,
          data,
        }: {
          where: { id: string; status?: string | { in: string[] } };
          data: Record<string, unknown>;
        }) => {
          const hit = commissions.find((c) => {
            if (c.id !== where.id) return false;
            if (typeof where.status === "string") return c.status === where.status;
            if (where.status && typeof where.status === "object" && "in" in where.status) {
              return where.status.in.includes(c.status);
            }
            return true;
          });
          if (!hit) return { count: 0 };
          Object.assign(hit, data, { updatedAt: new Date() });
          return { count: 1 };
        },
      ),
    },
    expense: {
      // Seeded approved expense must NEVER affect per-order commissions
      findMany: vi.fn().mockResolvedValue([
        { id: "exp-1", amount: new Decimal("5000.000"), status: "APPROVED", period: "2026-12" },
      ]),
    },
    financialTransaction: {
      findUnique: vi.fn().mockImplementation(async ({ where }: { where: { idempotencyKey: string } }) => {
        const hit = financialTransactions.find((f) => f.idempotencyKey === where.idempotencyKey);
        return hit ? { ...hit } : null;
      }),
      findMany: vi.fn().mockImplementation(
        async ({ where }: { where: { partnerId?: string; status?: string } }) => {
          return financialTransactions
            .filter(
              (f) =>
                (!where?.partnerId || f.partnerId === where.partnerId) &&
                (!where?.status || f.status === where.status),
            )
            .map((f) => ({ ...f }));
        },
      ),
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: `ft-${financialTransactions.length + 1}`,
          partnerId: String(data.partnerId),
          type: String(data.type),
          amount: data.amount as Prisma.Decimal,
          status: String(data.status),
          idempotencyKey: String(data.idempotencyKey),
          orderId: (data.orderId as string | null) ?? null,
          withdrawalId: (data.withdrawalId as string | null) ?? null,
          availableAt: (data.availableAt as Date | null) ?? null,
          description: (data.description as string | null) ?? null,
          createdById: (data.createdById as string | null) ?? null,
        };
        financialTransactions.push(row);
        return { ...row };
      }),
      updateMany: vi.fn().mockImplementation(
        async ({
          where,
          data,
        }: {
          where: { id?: { in: string[] }; status?: string };
          data: Record<string, unknown>;
        }) => {
          let count = 0;
          for (const row of financialTransactions) {
            if (
              (!where.id?.in || where.id.in.includes(row.id)) &&
              (!where.status || row.status === where.status)
            ) {
              Object.assign(row, data);
              count += 1;
            }
          }
          return { count };
        },
      ),
    },
    wallet: {
      upsert: vi.fn().mockResolvedValue({}),
    },
  } as unknown as Prisma.TransactionClient;

  return {
    mockDb,
    orderState,
    attributionState,
    commissions,
    financialTransactions,
  };
}

describe("Referral commission on DELIVERED + settlement gate + snapshot costs + idempotency", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates pending commission at DELIVERED from snapshot netRevenue - direct costs (excluding period expenses), blocks approval until AVAILABLE, then unlocks on settlement", async () => {
    const env = createIntegratedEnv();
    vi.mocked(prisma.$transaction).mockImplementation((async (cb: MockTxCallback) => cb(env.mockDb)) as never);

    // 1. Transition order IN_DELIVERY -> DELIVERED
    await changeOrderStatus({
      orderId: env.orderState.id,
      to: "DELIVERED",
      actorId: "admin-1",
      role: "ADMIN",
    });

    expect(env.attributionState.status).toBe("QUALIFIED");
    expect(env.orderState.earningStatus).toBe("PENDING");
    expect(env.commissions).toHaveLength(1);

    const comm = env.commissions[0]!;
    // R = 120.000, direct E = 40 + 2 + 7 = 49.000 -> P = 71.000 -> Pool B = 21.300 -> L1 (3%) = 0.639 DT
    expect(comm.status).toBe("PENDING_VERIFICATION");
    expect(comm.amount.toFixed(3)).toBe("0.639");
    const details = comm.calculationDetails as unknown as CommissionCalculationDetails;
    expect(details.revenue).toBe("120.000");
    expect(details.expenses).toBe("49.000");
    expect(details.profit).toBe("71.000");
    expect(details.remainingPool).toBe("21.300");
    expect(details.commissionRate).toBe("0.03");
    expect(details.requiresCostReview).toBe(false);
    // Period expenses were NEVER queried
    expect((env.mockDb as unknown as { expense: { findMany: ReturnType<typeof vi.fn> } }).expense.findMany).not.toHaveBeenCalled();

    // 2. Admin approval is BLOCKED while order earning is still PENDING
    await expect(
      approveReferralCommission(comm.id, "admin-1", undefined, env.mockDb),
    ).rejects.toThrow(ReferralCommissionError);

    // 3. Retry / duplicate trigger returns existing commission idempotently without throwing
    const retry = await ensureOrderReferralCommission(env.orderState.id, env.mockDb);
    expect(retry?.id).toBe(comm.id);
    expect(env.commissions).toHaveLength(1);

    // 4. Settlement moves order earning to AVAILABLE and promotes non-held commission to ELIGIBLE
    await settleDueEarnings({
      db: env.mockDb as unknown as NonNullable<Parameters<typeof settleDueEarnings>[0]>["db"],
      forceAll: true,
    });

    expect(env.orderState.earningStatus).toBe("AVAILABLE");
    expect(comm.status).toBe("ELIGIBLE");

    // 5. Now admin approval and payment succeed cleanly
    const approved = await approveReferralCommission(comm.id, "admin-1", undefined, env.mockDb);
    expect(approved.status).toBe("APPROVED_FOR_PAYMENT");

    const paid = await payReferralCommission(comm.id, "finance-1", "VIR-1001", { db: env.mockDb });
    expect(paid.status).toBe("PAID");
  });

  it("blocks payReferralCommission directly if source order earning is not AVAILABLE yet", async () => {
    const env = createIntegratedEnv();
    vi.mocked(prisma.$transaction).mockImplementation((async (cb: MockTxCallback) => cb(env.mockDb)) as never);

    await changeOrderStatus({
      orderId: env.orderState.id,
      to: "DELIVERED",
      actorId: "admin-1",
      role: "ADMIN",
    });

    // Simulate legacy/stale APPROVED_FOR_PAYMENT row whose source order is still PENDING
    const comm = env.commissions[0]!;
    comm.status = "APPROVED_FOR_PAYMENT";

    await expect(
      payReferralCommission(comm.id, "finance-1", "VIR-EARLY", { db: env.mockDb }),
    ).rejects.toThrow(/must settle to AVAILABLE/i);
  });

  it("holds commission for cost review (never silently using zero) when finalSnapshot or required costs are missing", async () => {
    const env = createIntegratedEnv({
      initialSnapshot: null,
      finalSnapshot: null,
      productCost: null,
    });
    vi.mocked(prisma.$transaction).mockImplementation((async (cb: MockTxCallback) => cb(env.mockDb)) as never);

    await changeOrderStatus({
      orderId: env.orderState.id,
      to: "DELIVERED",
      actorId: "admin-1",
      role: "ADMIN",
    });

    expect(env.commissions).toHaveLength(1);
    const comm = env.commissions[0]!;
    expect(comm.status).toBe("PENDING_VERIFICATION");
    expect(comm.amount.toFixed(3)).toBe("0.000");

    const details = comm.calculationDetails as unknown as CommissionCalculationDetails;
    expect(details.requiresCostReview).toBe(true);
    expect(details.missingCostData).toBe(true);
    expect(details.missingCostFields).toEqual(
      expect.arrayContaining(["finalSnapshot", "productCost"]),
    );
    expect(details.expenses).toBeNull();
    expect(details.profit).toBeNull();

    // Settlement of the order earning must NOT promote a cost-review-held commission to ELIGIBLE
    await settleDueEarnings({
      db: env.mockDb as unknown as NonNullable<Parameters<typeof settleDueEarnings>[0]>["db"],
      forceAll: true,
    });
    expect(env.orderState.earningStatus).toBe("AVAILABLE");
    expect(comm.status).toBe("PENDING_VERIFICATION");

    // Admin approval stays blocked while cost data is missing
    await expect(
      approveReferralCommission(comm.id, "admin-1", undefined, env.mockDb),
    ).rejects.toThrow(/cost data is missing/i);
  });

  it("documents zero-partner-earning current behavior: order stays earningStatus NONE and commission remains blocked awaiting AVAILABLE", async () => {
    const env = createIntegratedEnv({ partnerEarning: new Decimal("0.000") });
    vi.mocked(prisma.$transaction).mockImplementation((async (cb: MockTxCallback) => cb(env.mockDb)) as never);

    await changeOrderStatus({
      orderId: env.orderState.id,
      to: "DELIVERED",
      actorId: "admin-1",
      role: "ADMIN",
    });

    // Zero earning creates no FinancialTransaction and keeps earningStatus = NONE
    expect(env.financialTransactions).toHaveLength(0);
    expect(env.orderState.earningStatus).toBe("NONE");
    expect(env.commissions).toHaveLength(1);
    expect(env.commissions[0]!.status).toBe("PENDING_VERIFICATION");

    // Remains blocked at approval until explicit policy is decided for zero-earning orders
    await expect(
      approveReferralCommission(env.commissions[0]!.id, "admin-1", undefined, env.mockDb),
    ).rejects.toThrow(/must settle to AVAILABLE/i);
  });
});
