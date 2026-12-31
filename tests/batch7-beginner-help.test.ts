import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Decimal from "decimal.js";
import { fr } from "@/lib/i18n/dictionaries/fr";
import { en } from "@/lib/i18n/dictionaries/en";
import { ar } from "@/lib/i18n/dictionaries/ar";
import { ADMIN_PREFIXES, CONFIRMATION_PREFIXES, PARTNER_PREFIXES, matchPrefix } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import {
  BEGINNER_HELP_VIDEOS,
  HELP_YOUTUBE_CHANNEL_URL,
  WHATSAPP_SUPPORT,
} from "@/modules/support/constants";
import {
  getPartnerLevelStatus,
  getPartnersPerformanceOverview,
} from "@/modules/finance/performance-service";
import * as rbacModule from "@/lib/rbac";

function readSource(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
}

describe("Batch 7 — Partner /aide page and WhatsApp support constants/access", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("reserves /aide strictly for partners in route prefixes, middleware, and server guard", async () => {
    expect(PARTNER_PREFIXES).toContain("/aide");
    expect(matchPrefix("/aide", PARTNER_PREFIXES)).toBe(true);
    expect(matchPrefix("/aide", ADMIN_PREFIXES)).toBe(false);
    expect(matchPrefix("/aide", CONFIRMATION_PREFIXES)).toBe(false);

    const mw = readSource("src/middleware.ts");
    expect(mw).not.toContain('pathname === "/aide"');
    expect(mw).toContain("matchPrefix(pathname, PARTNER_PREFIXES)");

    const redirectErr = Object.assign(new Error("NEXT_REDIRECT"), {
      digest: "NEXT_REDIRECT;replace;/login;307;",
    });
    vi.spyOn(rbacModule, "requireSession").mockRejectedValueOnce(redirectErr);
    const { default: PartnerHelpPage } = await import("@/app/(partner)/aide/page");
    await expect(PartnerHelpPage()).rejects.toThrow("NEXT_REDIRECT");
    expect(rbacModule.requireSession).toHaveBeenCalledWith(["PARTNER"]);
  });

  it("locks the 6 beginner YouTube tutorials in order and WhatsApp constants cleanly", () => {
    expect(WHATSAPP_SUPPORT.displayNumber).toBe("26 460 677");
    expect(WHATSAPP_SUPPORT.href).toBe("https://wa.me/21626460677");
    expect(HELP_YOUTUBE_CHANNEL_URL).toBe("https://www.youtube.com/@e-compartenaire");

    expect(BEGINNER_HELP_VIDEOS.map((v) => v.id)).toEqual([
      "HuGql-AldqM",
      "FTKbNoJemwQ",
      "vAEER2IBabk",
      "ZD04fUPDoak",
      "SFfQ_oQff-s",
      "BIcUGVRIAnI",
    ]);
    for (const v of BEGINNER_HELP_VIDEOS) {
      expect(v.url).toBe(`https://www.youtube.com/watch=${v.id}`.replace("=", "?v="));
      expect(v.thumbnailUrl).toBe(`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`);
      expect(v.titleTunisianAr.length).toBeGreaterThan(10);
      expect(v.subtitleFr.toLowerCase()).toContain("tunisien");
      expect(v.subtitleEn.toLowerCase()).toContain("tunisian");
    }

    const aideSrc = readSource("src/app/(partner)/aide/page.tsx");
    expect(aideSrc).not.toContain("<iframe");
    expect(aideSrc).toContain('target="_blank"');
    expect(aideSrc).toContain('rel="noopener noreferrer"');
  });

  it("wires /aide and WhatsApp strictly in partner scope without adding a 6th bottom-bar item", () => {
    const shellSrc = readSource("src/components/layout/app-shell.tsx");
    expect(shellSrc).toContain('href: "/aide"');
    expect(shellSrc).toContain("WHATSAPP_SUPPORT.href");
    expect(shellSrc).toContain('scope === "partenaire"');
    expect(shellSrc).toContain("FloatingChatWidget");

    // Verify partnerBottom keeps strictly 5 items
    const bottomMatch = shellSrc.match(/function getPartnerBottom[\s\S]*?return \[([\s\S]*?)\];/);
    expect(bottomMatch).not.toBeNull();
    const bottomLinks = bottomMatch![1].match(/href:\s*"/g) ?? [];
    expect(bottomLinks).toHaveLength(5);
  });
});

describe("Batch 7 — i18n parity and Mon niveau card rules", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("provides matching FR/EN/AR keys for help, myLevel, and nav without earnings promises", () => {
    expect(Object.keys(en.nav).sort()).toEqual(Object.keys(fr.nav).sort());
    expect(Object.keys(ar.nav).sort()).toEqual(Object.keys(fr.nav).sort());

    const frLevelKeys = Object.keys(fr.partnerPortal.dashboard.myLevel).sort();
    expect(Object.keys(en.partnerPortal.dashboard.myLevel).sort()).toEqual(frLevelKeys);
    expect(Object.keys(ar.partnerPortal.dashboard.myLevel).sort()).toEqual(frLevelKeys);

    const frHelpKeys = Object.keys(fr.partnerPortal.help).sort();
    expect(Object.keys(en.partnerPortal.help).sort()).toEqual(frHelpKeys);
    expect(Object.keys(ar.partnerPortal.help).sort()).toEqual(frHelpKeys);

    for (const dictObj of [
      fr.partnerPortal.dashboard.myLevel,
      en.partnerPortal.dashboard.myLevel,
      ar.partnerPortal.dashboard.myLevel,
      fr.partnerPortal.help,
      en.partnerPortal.help,
      ar.partnerPortal.help,
    ]) {
      for (const val of Object.values(dictObj)) {
        expect(val.trim().length).toBeGreaterThan(0);
        expect(val).not.toMatch(/jusqu'à\s*\d+|up to\s*\d+|حتى\s*\d+\s*%/i);
      }
    }
  });

  it("returns null when no active levels exist and matches admin metrics identically across states", async () => {
    const levels = [
      {
        id: "lvl-gold",
        name: "Or",
        description: null,
        sharePercentage: new Decimal(50) as never,
        criteria: {
          minDeliveredOrders: 20,
          minDeliveryRate: 80,
          minConfirmationRate: 0,
          maxReturnRate: 20,
          minTurnover: 0,
          minActiveReferrals: 0,
          nameAr: "ذهبي",
          nameEn: "Gold",
        },
        isActive: true,
        sortOrder: 2,
        createdAt: new Date(),
        updatedAt: new Date(),
        _count: { partners: 0 },
      },
      {
        id: "lvl-silver",
        name: "Argent",
        description: null,
        sharePercentage: new Decimal(40) as never,
        criteria: {
          minDeliveredOrders: 5,
          minDeliveryRate: 70,
          minConfirmationRate: 0,
          maxReturnRate: 100,
          minTurnover: 0,
          minActiveReferrals: 0,
          nameAr: "فضي",
          nameEn: "Silver",
        },
        isActive: true,
        sortOrder: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
        _count: { partners: 1 },
      },
    ];

    // 0 active levels -> null
    vi.spyOn(prisma.performanceLevel, "findMany").mockResolvedValueOnce([]);
    vi.spyOn(prisma.partner, "findUnique").mockResolvedValueOnce({
      id: "p-1",
      code: "P1",
      displayName: "Partner 1",
      phone: null,
      userId: "u-1",
      defaultCommissionType: null,
      defaultCommissionValue: null,
      user: { id: "u-1", firstName: "A", lastName: "B", email: "p1@test" },
      performanceLevel: null,
    } as never);
    vi.spyOn(prisma.order, "groupBy").mockResolvedValueOnce([]);
    vi.spyOn(prisma.order, "findMany").mockResolvedValueOnce([]);
    vi.spyOn(prisma.systemSetting, "findUnique").mockResolvedValue(null);
    vi.spyOn(prisma.partnerProduct, "count").mockResolvedValueOnce(0);

    expect(await getPartnerLevelStatus("p-1")).toBeNull();

    // Partner with intermediate level (Silver) and custom rate + product overrides
    const orderGroupSpy = vi.spyOn(prisma.order, "groupBy");
    const orderFindManySpy = vi.spyOn(prisma.order, "findMany");
    const partnerCountSpy = vi.spyOn(prisma.partner, "count");

    vi.spyOn(prisma.performanceLevel, "findMany").mockResolvedValue(levels as never);
    vi.spyOn(prisma.partner, "findUnique").mockResolvedValue({
      id: "p-1",
      code: "P1",
      displayName: "Partner 1",
      phone: null,
      userId: "u-1",
      defaultCommissionType: "PERCENTAGE",
      defaultCommissionValue: new Decimal(45) as never,
      user: { id: "u-1", firstName: "A", lastName: "B", email: "p1@test" },
      performanceLevel: levels[1],
    } as never);
    orderGroupSpy.mockResolvedValue([
      { status: "DELIVERED", _count: { _all: 25 } },
      { status: "REFUSED", _count: { _all: 5 } },
    ] as never);
    orderFindManySpy.mockResolvedValue([
      { unitSellingPrice: 50, quantity: 25 },
    ] as never);
    vi.spyOn(prisma.partnerProduct, "count").mockResolvedValue(2);
    partnerCountSpy.mockResolvedValue(1);

    const status = await getPartnerLevelStatus("p-1");
    expect(status).not.toBeNull();
    // Strict scoping checks
    expect(orderGroupSpy).toHaveBeenCalledWith(
      expect.objectContaining({ where: { partnerId: "p-1" } }),
    );
    expect(orderFindManySpy).toHaveBeenCalledWith(
      expect.objectContaining({ where: { partnerId: "p-1", status: "DELIVERED" } }),
    );
    expect(status!.effectiveRate).toEqual({
      type: "PERCENTAGE",
      rate: 45,
      source: "PARTNER",
    });
    expect(status!.hasProductOverrides).toBe(true);
    expect(status!.overview.currentLevel?.name).toBe("Argent");
    expect(status!.overview.nextLevel?.name).toBe("Or");
    expect(status!.isMaxLevel).toBe(false);
    // 25 / 30 delivered = 83%, return = 17% <= 20% -> eligible for Gold -> awaiting validation
    expect(status!.pendingValidation).toBe(true);

    // Compare metrics against admin overview
    vi.spyOn(prisma.partner, "findMany")
      .mockResolvedValueOnce([
        {
          id: "p-1",
          code: "P1",
          displayName: "Partner 1",
          phone: null,
          userId: "u-1",
          user: { id: "u-1", firstName: "A", lastName: "B", email: "p1@test" },
          performanceLevel: levels[1],
        },
      ] as never)
      .mockResolvedValueOnce([
        { id: "ref-1", invitedByUserId: "u-1" },
      ] as never);
    orderGroupSpy.mockResolvedValueOnce([
      { partnerId: "p-1", status: "DELIVERED", _count: { _all: 25 } },
      { partnerId: "p-1", status: "REFUSED", _count: { _all: 5 } },
      { partnerId: "ref-1", status: "DELIVERED", _count: { _all: 1 } },
    ] as never);
    orderFindManySpy.mockResolvedValueOnce([
      { partnerId: "p-1", unitSellingPrice: 50, quantity: 25 },
    ] as never);

    const adminOverview = await getPartnersPerformanceOverview();
    expect(adminOverview[0].metrics).toEqual(status!.overview.metrics);
    expect(adminOverview[0].nextLevelProgress).toEqual(status!.overview.nextLevelProgress);
  });

  it("skips neutral criteria in my-level-card and places it under checklist on dashboard", () => {
    const cardSrc = readSource("src/app/(partner)/tableau-de-bord/my-level-card.tsx");
    expect(cardSrc).toContain("checks.deliveredOrders.required > 0");
    expect(cardSrc).toContain("checks.returnRate.required < 100");
    expect(cardSrc).toContain("ml.pendingValidation");
    expect(cardSrc).toContain("ml.maxLevelTitle");

    const dashSrc = readSource("src/app/(partner)/tableau-de-bord/page.tsx");
    const checklistPos = dashSrc.indexOf("<PartnerFirstOrderChecklist");
    const levelCardPos = dashSrc.indexOf("<PartnerMyLevelCard");
    expect(checklistPos).toBeGreaterThan(-1);
    expect(levelCardPos).toBeGreaterThan(checklistPos);
  });

  it("isolates WhatsApp displayNumber and level ratios in LTR for RTL Arabic rendering", () => {
    const aideSrc = readSource("src/app/(partner)/aide/page.tsx");
    expect(aideSrc).toContain("<bdi");
    expect(aideSrc).toContain('dir="ltr"');
    expect(aideSrc).toContain('unicodeBidi: "isolate"');
    expect(aideSrc).toContain("{WHATSAPP_SUPPORT.displayNumber}");

    const shellSrc = readSource("src/components/layout/app-shell.tsx");
    expect(shellSrc).toContain("\\u2066${WHATSAPP_SUPPORT.displayNumber}\\u2069");

    const cardSrc = readSource("src/app/(partner)/tableau-de-bord/my-level-card.tsx");
    expect(cardSrc).toContain('dir="ltr"');
    expect(cardSrc).toContain("<bdi");
    expect(cardSrc).toContain('unicodeBidi: "isolate"');
    expect(cardSrc).toContain("renderRatioLtr");
  });
});
