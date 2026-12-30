import { beforeEach, describe, expect, it, vi } from "vitest";
import Decimal from "decimal.js";
import type { Prisma } from "@prisma/client";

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

vi.mock("@/modules/finance/ledger", async () => {
  const actual = await vi.importActual<typeof import("@/modules/finance/ledger")>(
    "@/modules/finance/ledger",
  );
  return {
    ...actual,
    createPartnerEarning: vi.fn(async (db: Prisma.TransactionClient, orderId: string) => {
      await db.order.update({
        where: { id: orderId },
        data: { earningStatus: "PENDING" },
      });
      return { amount: new Decimal("12.000") };
    }),
  };
});

import { prisma } from "@/lib/prisma";
import { recordAudit } from "@/modules/audit/service";
import { checkAndQualifyOrder, FIXED_REQUIRED_ORDERS_TO_QUALIFY } from "@/modules/referrals/qualification";
import {
  DEFAULT_REQUIRED_ORDERS_TO_QUALIFY,
  getReferralThresholdSettings,
  updateReferralSettings,
} from "@/modules/referrals/levels";
import { SETTING_DEFAULTS, SETTING_KEYS } from "@/modules/settings/defaults";
import { changeOrderStatus } from "@/modules/orders/status";
import { settleDueEarnings } from "@/modules/finance/ledger";

type MockTxCallback = (tx: Prisma.TransactionClient) => Promise<unknown>;

describe("Referral qualification rule — fixed 1 delivered order", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sets runtime defaults and fixed threshold constants to 1 delivered order", () => {
    expect(FIXED_REQUIRED_ORDERS_TO_QUALIFY).toBe(1);
    expect(DEFAULT_REQUIRED_ORDERS_TO_QUALIFY).toBe(1);
    expect(SETTING_DEFAULTS[SETTING_KEYS.REFERRAL_REQUIRED_ORDERS_TO_QUALIFY]).toBe(1);
  });

  it("qualifies immediately on the 1st DELIVERED order even when earningStatus is still PENDING", async () => {
    const mockDb = {
      order: {
        findUnique: vi.fn().mockResolvedValue({
          id: "order-1",
          partnerId: "partner-filleul",
          status: "DELIVERED",
          earningStatus: "PENDING",
        }),
        count: vi.fn().mockResolvedValue(1),
      },
      referralAttribution: {
        findUnique: vi.fn().mockResolvedValue({
          id: "attr-1",
          referrerPartnerId: "partner-parrain",
          referredPartnerId: "partner-filleul",
          status: "PENDING_QUALIFICATION",
          qualifyingOrderId: null,
          qualifiedAt: null,
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      systemSetting: {
        findUnique: vi.fn().mockResolvedValue({ key: "referral.required_orders_to_qualify", valueJson: 3 }),
      },
      auditLog: {
        create: vi.fn().mockResolvedValue({ id: "audit-1" }),
      },
    } as unknown as Prisma.TransactionClient;

    const result = await checkAndQualifyOrder("order-1", mockDb);

    expect(result).toEqual({
      qualified: true,
      referrerPartnerId: "partner-parrain",
      attributionId: "attr-1",
    });
    expect(mockDb.referralAttribution.updateMany).toHaveBeenCalledWith({
      where: {
        id: "attr-1",
        status: "PENDING_QUALIFICATION",
      },
      data: {
        status: "QUALIFIED",
        qualifyingOrderId: "order-1",
        qualifiedAt: expect.any(Date),
      },
    });
    expect(recordAudit).toHaveBeenCalledWith(
      mockDb,
      expect.objectContaining({
        action: "REFERRAL_QUALIFIED",
        entityType: "ReferralAttribution",
        entityId: "attr-1",
        after: expect.objectContaining({
          status: "QUALIFIED",
          qualifyingOrderId: "order-1",
          referrerPartnerId: "partner-parrain",
          referredPartnerId: "partner-filleul",
        }),
      }),
    );
  });

  it("rejects non-delivered orders (CONFIRMED, SHIPPED, RETURNED, CANCELLED) even if earningStatus is AVAILABLE", async () => {
    for (const status of ["CONFIRMED", "SHIPPED", "RETURNED", "CANCELLED"] as const) {
      const mockDb = {
        order: {
          findUnique: vi.fn().mockResolvedValue({
            id: `order-${status.toLowerCase()}`,
            partnerId: "partner-filleul",
            status,
            earningStatus: "AVAILABLE",
          }),
          count: vi.fn().mockResolvedValue(0),
        },
        referralAttribution: {
          findUnique: vi.fn(),
          updateMany: vi.fn(),
        },
        auditLog: { create: vi.fn() },
      } as unknown as Prisma.TransactionClient;

      const result = await checkAndQualifyOrder(`order-${status.toLowerCase()}`, mockDb);

      expect(result).toEqual({ qualified: false, reason: "ORDER_NOT_DELIVERED" });
      expect(mockDb.referralAttribution.findUnique).not.toHaveBeenCalled();
      expect(mockDb.referralAttribution.updateMany).not.toHaveBeenCalled();
      expect(mockDb.auditLog.create).not.toHaveBeenCalled();
    }
  });

  it("remains idempotent on subsequent orders or retries without duplicating updates or audits", async () => {
    const mockDb = {
      order: {
        findUnique: vi.fn().mockResolvedValue({
          id: "order-2",
          partnerId: "partner-filleul",
          status: "DELIVERED",
          earningStatus: "AVAILABLE",
        }),
        count: vi.fn().mockResolvedValue(2),
      },
      referralAttribution: {
        findUnique: vi.fn().mockResolvedValue({
          id: "attr-1",
          referrerPartnerId: "partner-parrain",
          referredPartnerId: "partner-filleul",
          status: "QUALIFIED",
          qualifyingOrderId: "order-1",
          qualifiedAt: new Date("2026-01-01T10:00:00Z"),
        }),
        updateMany: vi.fn(),
      },
      auditLog: { create: vi.fn() },
    } as unknown as Prisma.TransactionClient;

    const result = await checkAndQualifyOrder("order-2", mockDb);

    expect(result).toEqual({
      qualified: false,
      reason: "ALREADY_QUALIFIED",
      referrerPartnerId: "partner-parrain",
      attributionId: "attr-1",
    });
    expect(mockDb.referralAttribution.updateMany).not.toHaveBeenCalled();
    expect(mockDb.auditLog.create).not.toHaveBeenCalled();
  });

  it("ignores stale DB setting value (3) in getReferralThresholdSettings and updateReferralSettings", async () => {
    const upsert = vi.fn().mockResolvedValue({});
    const mockDb = {
      systemSetting: {
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { key: string } }) => {
          if (where.key === SETTING_KEYS.REFERRAL_REQUIRED_ORDERS_TO_QUALIFY) {
            return { key: where.key, value: 3 };
          }
          if (where.key === SETTING_KEYS.REFERRAL_AUTO_PROMOTION_ENABLED) {
            return { key: where.key, value: true };
          }
          return null;
        }),
        upsert,
      },
    } as unknown as Prisma.TransactionClient;

    const settings = await getReferralThresholdSettings(mockDb);
    expect(settings.requiredOrdersToQualify).toBe(1);
    expect(settings.autoPromotionEnabled).toBe(true);

    await updateReferralSettings(
      {
        requiredOrdersToQualify: 3,
        autoPromotionEnabled: false,
      },
      "admin-1",
      mockDb,
    );

    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { key: "referral.required_orders_to_qualify" },
        update: expect.objectContaining({ value: 1 }),
        create: expect.objectContaining({ value: 1 }),
      }),
    );
  });

  it("qualifies attribution during changeOrderStatus -> DELIVERED before settlement, and settleDueEarnings stays idempotent", async () => {
    const orderState = {
      id: "ord-delivery-1",
      orderNumber: "ORD-1001",
      partnerId: "partner-filleul",
      status: "IN_DELIVERY" as string,
      earningStatus: "NONE" as string,
      deliveredAt: null as Date | null,
      cancelledAt: null as Date | null,
      returnedAt: null as Date | null,
      initialSnapshot: { version: 1 },
      finalSnapshot: { version: 1 },
      partnerConfirmedAt: new Date("2026-01-01T09:00:00Z"),
      totalPrice: new Decimal("65.000"),
      deliveryMethod: "PLATFORM",
      partner: { id: "partner-filleul", userId: "user-filleul" },
    };

    const attributionState = {
      id: "attr-delivery-1",
      referrerPartnerId: "partner-parrain",
      referredPartnerId: "partner-filleul",
      status: "PENDING_QUALIFICATION" as string,
      qualifyingOrderId: null as string | null,
      qualifiedAt: null as Date | null,
    };

    const txRecord = {
      id: "ft-1",
      partnerId: "partner-filleul",
      orderId: "ord-delivery-1",
      type: "PARTNER_EARNING",
      status: "PENDING" as string,
      amount: new Decimal("12.000"),
      availableAt: new Date("2026-01-03T00:00:00Z"),
    };

    const attributionUpdates: unknown[] = [];

    const mockDb = {
      order: {
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id: string } }) => {
          if (where.id !== orderState.id) return null;
          return { ...orderState };
        }),
        findUniqueOrThrow: vi.fn().mockImplementation(async ({ where }: { where: { id: string } }) => {
          if (where.id !== orderState.id) {
            throw new Error(`Order ${where.id} not found`);
          }
          return { ...orderState, items: [], shipment: null };
        }),
        update: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
          Object.assign(orderState, data);
          if (data.status === "DELIVERED" && data.earningStatus === undefined) {
            // Simulate delivered status update; createPartnerEarning mock sets earningStatus = PENDING next
          }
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
        count: vi.fn().mockImplementation(async ({ where }: { where: { partnerId: string; status: string } }) => {
          return orderState.partnerId === where.partnerId && orderState.status === where.status ? 1 : 0;
        }),
      },
      orderStatusHistory: {
        create: vi.fn().mockResolvedValue({ id: "osh-1" }),
      },
      shipment: {
        upsert: vi.fn().mockResolvedValue({ id: "sh-1" }),
      },
      referralAttribution: {
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { referredPartnerId: string } }) => {
          if (where.referredPartnerId !== attributionState.referredPartnerId) return null;
          return { ...attributionState };
        }),
        updateMany: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string; status: string }; data: Record<string, unknown> }) => {
          attributionUpdates.push({ where, data });
          if (attributionState.id === where.id && attributionState.status === where.status) {
            Object.assign(attributionState, data);
            return { count: 1 };
          }
          return { count: 0 };
        }),
      },
      systemSetting: {
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { key: string } }) => {
          if (where.key === SETTING_KEYS.REFERRAL_REQUIRED_ORDERS_TO_QUALIFY) {
            return { key: where.key, value: 3 };
          }
          return null;
        }),
      },
      auditLog: {
        create: vi.fn().mockResolvedValue({ id: "audit-1" }),
      },
      financialTransaction: {
        findMany: vi.fn().mockImplementation(async ({ where }: { where: { status?: string } }) => {
          if (where.status === txRecord.status) {
            return [{ id: txRecord.id, partnerId: txRecord.partnerId, orderId: txRecord.orderId, type: txRecord.type }];
          }
          return [];
        }),
        updateMany: vi.fn().mockImplementation(async ({ data }: { data: { status: string } }) => {
          txRecord.status = data.status;
          return { count: 1 };
        }),
        groupBy: vi.fn().mockResolvedValue([{ status: "AVAILABLE", _sum: { amount: new Decimal("12.000") } }]),
      },
      wallet: {
        findUnique: vi.fn().mockResolvedValue({
          partnerId: "partner-filleul",
          pendingBalance: new Decimal("12.000"),
          availableBalance: new Decimal("0.000"),
        }),
        upsert: vi.fn().mockResolvedValue({}),
      },
      withdrawalRequest: {
        aggregate: vi.fn().mockResolvedValue({ _sum: { amount: new Decimal("0.000") } }),
      },
    } as unknown as Prisma.TransactionClient;

    vi.mocked(prisma.$transaction).mockImplementation((async (cb: MockTxCallback) => cb(mockDb)) as never);

    // 1. Transition order to DELIVERED -> creates PENDING partner earning & immediately qualifies referral
    await changeOrderStatus({
      orderId: orderState.id,
      to: "DELIVERED",
      actorId: "admin-1",
      role: "ADMIN",
    });

    expect(orderState.status).toBe("DELIVERED");
    expect(orderState.earningStatus).toBe("PENDING");
    expect(attributionState.status).toBe("QUALIFIED");
    expect(attributionState.qualifyingOrderId).toBe("ord-delivery-1");
    expect(txRecord.status).toBe("PENDING");
    expect(attributionUpdates).toHaveLength(1);
    const qualifiedAuditsAfterDelivery = vi
      .mocked(recordAudit)
      .mock.calls.filter(([, entry]) => entry.action === "REFERRAL_QUALIFIED");
    expect(qualifiedAuditsAfterDelivery).toHaveLength(1);
    expect(qualifiedAuditsAfterDelivery[0]?.[1].entityId).toBe("attr-delivery-1");

    // 2. Later settlement unlocks partner earning without duplicating qualification or referral audit
    const settled = await settleDueEarnings({
      db: mockDb as unknown as NonNullable<Parameters<typeof settleDueEarnings>[0]>["db"],
      forceAll: true,
    });

    expect(settled).toEqual({ settled: 1, partners: ["partner-filleul"] });
    expect(orderState.earningStatus).toBe("AVAILABLE");
    expect(txRecord.status).toBe("AVAILABLE");
    expect(attributionState.status).toBe("QUALIFIED");
    expect(attributionUpdates).toHaveLength(1);
    const qualifiedAuditsAfterSettlement = vi
      .mocked(recordAudit)
      .mock.calls.filter(([, entry]) => entry.action === "REFERRAL_QUALIFIED");
    expect(qualifiedAuditsAfterSettlement).toHaveLength(1);
  });
});
