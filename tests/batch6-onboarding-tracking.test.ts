import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fr } from "@/lib/i18n/dictionaries/fr";
import { en } from "@/lib/i18n/dictionaries/en";
import { ar } from "@/lib/i18n/dictionaries/ar";
import { prisma } from "@/lib/prisma";
import { getPartnerDashboardData } from "@/modules/analytics/partner";
import { changeOrderStatus, StatusError } from "@/modules/orders/status";
import { bulkChangeStatus } from "@/modules/logistics/bulk";

function readSource(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
}

describe("Batch 6 — First-order onboarding checklist", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("provides matching FR/EN/AR keys with zero earnings promises", () => {
    const frChecklist = fr.partnerPortal.dashboard.firstOrderChecklist;
    const enChecklist = en.partnerPortal.dashboard.firstOrderChecklist;
    const arChecklist = ar.partnerPortal.dashboard.firstOrderChecklist;

    const frKeys = Object.keys(frChecklist).sort();
    expect(Object.keys(enChecklist).sort()).toEqual(frKeys);
    expect(Object.keys(arChecklist).sort()).toEqual(frKeys);

    const forbidden = /\b(gain|profit|earning|commission|bonus|dt|tnd|dinars?)\b|ربح|عمولة|مكسب|د\.ت/i;
    for (const dictObj of [frChecklist, enChecklist, arChecklist]) {
      for (const value of Object.values(dictObj)) {
        expect(value.trim().length).toBeGreaterThan(0);
        expect(value).not.toMatch(forbidden);
      }
    }
  });

  it("computes step (c)/(d) strictly scoped to partnerId and ignores CANCELLED", async () => {
    const groupBySpy = vi.spyOn(prisma.order, "groupBy");
    vi.spyOn(prisma.wallet, "findUnique").mockResolvedValue(null);
    vi.spyOn(prisma.order, "count").mockResolvedValue(1);
    vi.spyOn(prisma.order, "findMany").mockResolvedValue([]);
    vi.spyOn(prisma.partnerProduct, "count").mockResolvedValue(1);
    vi.spyOn(prisma.partnerProduct, "findFirst").mockResolvedValue({
      productId: "prod-kit-1",
    } as never);

    // Only CANCELLED order -> step (c) must remain false
    groupBySpy.mockResolvedValueOnce([
      { status: "CANCELLED", _count: { _all: 2 } },
    ] as never);

    const cancelledOnly = await getPartnerDashboardData("partner-scoped-1");
    expect(groupBySpy).toHaveBeenCalledWith(
      expect.objectContaining({ where: { partnerId: "partner-scoped-1" } }),
    );
    expect(cancelledOnly.onboarding).toEqual({
      hasNonCancelledOrder: false,
      hasDeliveredOrder: false,
      firstProductId: "prod-kit-1",
    });

    // Non-cancelled order (PENDING) -> step (c) true, step (d) false
    groupBySpy.mockResolvedValueOnce([
      { status: "CANCELLED", _count: { _all: 1 } },
      { status: "PENDING", _count: { _all: 1 } },
    ] as never);

    const pendingRes = await getPartnerDashboardData("partner-scoped-1");
    expect(pendingRes.onboarding.hasNonCancelledOrder).toBe(true);
    expect(pendingRes.onboarding.hasDeliveredOrder).toBe(false);

    // Delivered order -> both true so card auto-hides
    groupBySpy.mockResolvedValueOnce([
      { status: "DELIVERED", _count: { _all: 1 } },
    ] as never);

    const deliveredRes = await getPartnerDashboardData("partner-scoped-1");
    expect(deliveredRes.onboarding.hasNonCancelledOrder).toBe(true);
    expect(deliveredRes.onboarding.hasDeliveredOrder).toBe(true);
  });

  it("wires per-user localStorage checklist, kit anchor, and responsive RTL markup", () => {
    const checklistSrc = readSource(
      "src/app/(partner)/tableau-de-bord/first-order-checklist.tsx",
    );
    expect(checklistSrc).toContain("ep_first_order_checklist:${userId}");
    expect(checklistSrc).toContain("useSyncExternalStore");
    expect(checklistSrc).toContain("if (hasDeliveredOrder || localState.hidden)");
    expect(checklistSrc).toContain('href: "/catalogue"');
    expect(checklistSrc).toContain('href: "/nouvelle-commande"');
    expect(checklistSrc).toContain("rtl:rotate-180");

    const dashboardSrc = readSource(
      "src/app/(partner)/tableau-de-bord/page.tsx",
    );
    expect(dashboardSrc).toContain("PartnerFirstOrderChecklist");
    expect(dashboardSrc).toContain("#kit-marketing");

    const catDetailSrc = readSource("src/app/(partner)/catalogue/[id]/page.tsx");
    expect(catDetailSrc).toContain('id="kit-marketing"');
  });
});

describe("Batch 6 — Mandatory tracking number before IN_DELIVERY", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("refuses SHIPPED -> IN_DELIVERY when trackingNumber is missing or whitespace", async () => {
    for (const trackingNumber of [null, "", "   "]) {
      vi.spyOn(prisma, "$transaction").mockImplementationOnce((async (
        fn: (tx: unknown) => Promise<unknown>,
      ) => {
        const fakeTx = {
          order: {
            findUniqueOrThrow: vi.fn().mockResolvedValue({
              id: "ord-1",
              orderNumber: "2026-0099",
              status: "SHIPPED",
              statusBeforeHold: null,
              initialSnapshot: null,
              finalSnapshot: null,
              items: [],
              shipment: trackingNumber === null ? null : { trackingNumber },
            }),
          },
        };
        return fn(fakeTx);
      }) as never);

      await expect(
        changeOrderStatus({
          orderId: "ord-1",
          to: "IN_DELIVERY",
          actorId: "admin-1",
          role: "ADMIN",
        }),
      ).rejects.toSatisfy((err: unknown) => {
        return (
          err instanceof StatusError &&
          err.message.includes("#2026-0099") &&
          err.message.includes("bloc Livraison / colis")
        );
      });
    }
  });

  it("isolates bulk SHIPPED -> IN_DELIVERY failures and keeps failed details", async () => {
    vi.spyOn(prisma, "$transaction").mockImplementation((async (
      fn: (tx: unknown) => Promise<unknown>,
    ) => {
      const okOrder = {
        id: "ord-ok",
        orderNumber: "2026-0101",
        partnerId: "p-1",
        status: "SHIPPED",
        statusBeforeHold: null,
        initialSnapshot: null,
        finalSnapshot: null,
        quantity: 1,
        grossPartnerEarning: null,
        updatedAt: new Date(),
        partner: { userId: "u-1" },
        items: [],
        shipment: { trackingNumber: "TRK-7788" },
      };
      let currentTarget = "ord-ok";
      const fakeTx = {
        order: {
          findUniqueOrThrow: vi.fn().mockImplementation(({ where }: { where: { id: string } }) => {
            currentTarget = where.id;
            if (where.id === "ord-missing") {
              return Promise.resolve({
                ...okOrder,
                id: "ord-missing",
                orderNumber: "2026-0100",
                shipment: { trackingNumber: "  " },
              });
            }
            return Promise.resolve({
              ...okOrder,
              status: fakeTx.__refreshed ? "IN_DELIVERY" : "SHIPPED",
            });
          }),
          updateMany: vi.fn().mockImplementation(() => {
            fakeTx.__refreshed = true;
            return Promise.resolve({ count: currentTarget === "ord-ok" ? 1 : 0 });
          }),
        },
        __refreshed: false,
        shipment: {
          upsert: vi.fn().mockResolvedValue({}),
          update: vi.fn().mockResolvedValue({}),
        },
        orderStatusHistory: { create: vi.fn().mockResolvedValue({}) },
        auditLog: { create: vi.fn().mockResolvedValue({}) },
        partner: { findUnique: vi.fn().mockResolvedValue({ userId: "u-1" }) },
        notification: { create: vi.fn().mockResolvedValue({}) },
        user: {
          findUnique: vi.fn().mockResolvedValue({ preferredLanguage: "fr" }),
          findMany: vi.fn().mockResolvedValue([]),
        },
        confirmationAssignment: { findUnique: vi.fn().mockResolvedValue(null) },
        pushSubscription: { findMany: vi.fn().mockResolvedValue([]) },
      };
      return fn(fakeTx);
    }) as never);

    const res = await bulkChangeStatus({
      orderIds: ["ord-ok", "ord-missing"],
      to: "IN_DELIVERY",
      actorId: "admin-1",
      role: "ADMIN",
    });

    expect(res.applied).toBe(1);
    expect(res.failed).toHaveLength(1);
    expect(res.failed[0]).toEqual({
      orderId: "ord-missing",
      error: expect.stringContaining("#2026-0100"),
    });
    expect(res.failed[0].error).toContain("bloc Livraison / colis");
  });

  it("wires missing tracking badge, bulk error list, and order detail link in UI", () => {
    const logisticsPage = readSource("src/app/(admin)/logistique/page.tsx");
    expect(logisticsPage).toContain("N° de suivi manquant");
    expect(logisticsPage).toContain("رقم التتبع مفقود");
    expect(logisticsPage).toContain("Tracking number missing");

    const laneActions = readSource("src/app/(admin)/logistique/lane-actions.tsx");
    expect(laneActions).toContain("state.failedItems");

    const orderStatusActions = readSource(
      "src/app/(admin)/commandes/[id]/status-actions.tsx",
    );
    expect(orderStatusActions).toContain('href="#livraison"');
    expect(orderStatusActions).toContain("Livraison / colis");
  });
});
