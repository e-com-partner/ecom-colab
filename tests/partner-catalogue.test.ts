import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  computeCatalogueEstimatedProfit,
  listAssignedProducts,
  getPartnerCatalogueStats,
} from "@/modules/products/partner-catalogue";
import {
  calculateOrderContribution,
  resolveContributionRate,
} from "@/modules/finance/contribution-engine";
import { prisma } from "@/lib/prisma";
import type { Category, PartnerProduct } from "@prisma/client";

describe("Partner Catalogue Service", () => {
  const mockPartnerId = "partner-123";

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("lists assigned products and enforces active category filter", async () => {
    const findManySpy = vi.spyOn(prisma.partnerProduct, "findMany").mockResolvedValue([
      {
        partnerId: mockPartnerId,
        productId: "p1",
        status: "ACTIVE",
        assignedAt: new Date(),
        product: {
          id: "p1",
          name: "Blendeuse Pro",
          description: "Mixeur haute vitesse",
          sellingPrice: 120,
          status: "ACTIVE",
          categoryId: "cat-cuisine",
          isWinning: true,
          isNew: false,
          isRecommended: true,
          categoryRef: { id: "cat-cuisine", name: "Cuisine", isActive: true },
          media: [],
          marketingAssets: [],
        },
      },
    ] as unknown as PartnerProduct[]);

    const products = await listAssignedProducts(mockPartnerId, {
      badge: "WINNING",
    });

    expect(products.length).toBe(1);
    expect(products[0].product.name).toBe("Blendeuse Pro");
    expect(products[0].product.isWinning).toBe(true);

    expect(findManySpy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          partnerId: mockPartnerId,
          status: "ACTIVE",
          product: expect.objectContaining({
            status: { in: ["ACTIVE", "OUT_OF_STOCK"] },
            OR: [
              { categoryId: null },
              { categoryRef: { isActive: true } },
            ],
            AND: expect.arrayContaining([
              { isWinning: true },
            ]),
          }),
        }),
      }),
    );
  });

  it("filters assigned products by category ID, slug or legacy name", async () => {
    const findManySpy = vi.spyOn(prisma.partnerProduct, "findMany").mockResolvedValue([]);

    await listAssignedProducts(mockPartnerId, {
      categoryId: "cuisine-pro",
    });

    expect(findManySpy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          partnerId: mockPartnerId,
          product: expect.objectContaining({
            AND: expect.arrayContaining([
              {
                OR: [
                  { categoryId: "cuisine-pro" },
                  { category: "cuisine-pro" },
                  { categoryRef: { id: "cuisine-pro" } },
                  { categoryRef: { slug: "cuisine-pro" } },
                ],
              },
            ]),
          }),
        }),
      }),
    );
  });

  it("calculates partner catalogue stats correctly per category and badge", async () => {
    vi.spyOn(prisma.category, "findMany").mockResolvedValue([
      {
        id: "cat-1",
        name: "Maison",
        nameAr: "المنزل",
        slug: "maison",
        icon: "Home",
        imageUrl: null,
        displayOrder: 1,
      },
      {
        id: "cat-2",
        name: "Cuisine",
        nameAr: "المطبخ",
        slug: "cuisine",
        icon: "Utensils",
        imageUrl: null,
        displayOrder: 2,
      },
    ] as unknown as Category[]);

    vi.spyOn(prisma.partnerProduct, "findMany").mockResolvedValue([
      {
        product: {
          id: "p1",
          categoryId: "cat-1",
          isWinning: true,
          isNew: true,
          isRecommended: false,
        },
      },
      {
        product: {
          id: "p2",
          categoryId: "cat-1",
          isWinning: false,
          isNew: false,
          isRecommended: true,
        },
      },
      {
        product: {
          id: "p3",
          categoryId: "cat-2",
          isWinning: true,
          isNew: false,
          isRecommended: true,
        },
      },
    ] as unknown as PartnerProduct[]);

    const stats = await getPartnerCatalogueStats(mockPartnerId);

    expect(stats.totalAssigned).toBe(3);
    expect(stats.winningCount).toBe(2);
    expect(stats.newCount).toBe(1);
    expect(stats.recommendedCount).toBe(2);

    const maisonCat = stats.categories.find((c) => c.id === "cat-1");
    expect(maisonCat?.productCount).toBe(2);

    const cuisineCat = stats.categories.find((c) => c.id === "cat-2");
    expect(cuisineCat?.productCount).toBe(1);
  });

  it("retrieves product purchaseCost alongside sellingPrice for partner margin calculation", async () => {
    vi.spyOn(prisma.partnerProduct, "findMany").mockResolvedValue([
      {
        partnerId: mockPartnerId,
        productId: "p1",
        status: "ACTIVE",
        assignedAt: new Date(),
        product: {
          id: "p1",
          name: "Casque Audio Bluetooth",
          sellingPrice: 89.0,
          purchaseCost: 35.5,
          status: "ACTIVE",
          media: [
            {
              id: "m1",
              type: "THUMBNAIL",
              googleDriveUrl: "https://drive.google.com/file/d/1a2b3c4d5e6f7g8h9i0j/view",
              title: "Vue principale",
              sortOrder: 0,
            },
            {
              id: "m2",
              type: "IMAGE",
              googleDriveUrl: "https://drive.google.com/file/d/0j9i8h7g6f5e4d3c2b1a/view",
              title: "Vue latérale",
              sortOrder: 1,
            },
          ],
          marketingAssets: [
            { id: "a1", kind: "AD_COPY", title: "Argumentaire de vente" },
          ],
        },
      },
      {
        partnerId: mockPartnerId,
        productId: "p2",
        status: "ACTIVE",
        assignedAt: new Date(),
        product: {
          id: "p2",
          name: "Produit Sans Coût d'Achat",
          sellingPrice: 45.0,
          purchaseCost: null, // Graceful null handling
          status: "ACTIVE",
          media: [],
          marketingAssets: [],
        },
      },
    ] as unknown as PartnerProduct[]);

    const assignments = await listAssignedProducts(mockPartnerId);

    expect(assignments).toHaveLength(2);

    // Product 1: Complete pricing and multiple media
    const prod1 = assignments[0].product;
    expect(prod1.sellingPrice).toBe(89.0);
    expect(prod1.purchaseCost).toBe(35.5);
    expect(prod1.media).toHaveLength(2);
    expect(prod1.marketingAssets).toHaveLength(1);

    // Product 2: Gracefully handles missing purchaseCost
    const prod2 = assignments[1].product;
    expect(prod2.sellingPrice).toBe(45.0);
    expect(prod2.purchaseCost).toBeNull();
  });

  it("selects partnerProduct commission fields and product packagingCost/deliveryCost", async () => {
    const findManySpy = vi.spyOn(prisma.partnerProduct, "findMany").mockResolvedValue([]);
    await listAssignedProducts(mockPartnerId);

    expect(findManySpy).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          commissionType: true,
          commissionValue: true,
          product: expect.objectContaining({
            select: expect.objectContaining({
              packagingCost: true,
              deliveryCost: true,
              purchaseCost: true,
              sellingPrice: true,
            }),
          }),
        }),
      }),
    );
  });
});

describe("computeCatalogueEstimatedProfit — parity with Nouvelle commande", () => {
  const baseProduct = {
    sellingPrice: 80,
    purchaseCost: 30,
    packagingCost: 3,
    deliveryCost: 7,
  };
  // Contribution = 80 - (30 + 3 + 7) = 40.00 DT
  const globalCommission = { commissionType: "PERCENTAGE" as const, commissionValue: 30 };
  const minContribution = 7;

  function expectedNewOrderProfit(params: {
    partnerProduct?: { commissionType?: "PERCENTAGE" | "FIXED" | null; commissionValue?: number | null };
    partner?: { defaultCommissionType?: "PERCENTAGE" | "FIXED" | null; defaultCommissionValue?: number | null; performanceLevel?: { id: string; name: string; sharePercentage: number; isActive: boolean } | null };
    product?: typeof baseProduct;
  }) {
    const prod = params.product ?? baseProduct;
    const rule = resolveContributionRate({
      partnerProduct: params.partnerProduct,
      partner: {
        commissionType: params.partner?.defaultCommissionType,
        commissionValue: params.partner?.defaultCommissionValue,
      },
      performanceLevel: params.partner?.performanceLevel,
      global: globalCommission,
    });
    const calc = calculateOrderContribution({
      sellingPrice: prod.sellingPrice,
      quantity: 1,
      purchaseCost: prod.purchaseCost,
      packagingCost: prod.packagingCost,
      deliveryCost: prod.deliveryCost,
      discount: 0,
      minContributionThreshold: minContribution,
      rateRule: rule,
    });
    if (!calc.isEligible || calc.partnerEarning.lte(0)) return null;
    return calc.partnerEarning.toNumber();
  }

  it("matches Nouvelle commande with partner+product override (PERCENTAGE and FIXED)", () => {
    const pctProfit = computeCatalogueEstimatedProfit({
      partnerProduct: { commissionType: "PERCENTAGE", commissionValue: 45 },
      partner: {
        defaultCommissionType: "PERCENTAGE",
        defaultCommissionValue: 25,
        performanceLevel: { id: "lvl-1", name: "Gold", sharePercentage: 40, isActive: true },
      },
      globalCommission,
      minContribution,
      product: baseProduct,
    });
    expect(pctProfit).toBe(18); // 40 * 45% = 18
    expect(pctProfit).toBe(
      expectedNewOrderProfit({
        partnerProduct: { commissionType: "PERCENTAGE", commissionValue: 45 },
        partner: {
          defaultCommissionType: "PERCENTAGE",
          defaultCommissionValue: 25,
          performanceLevel: { id: "lvl-1", name: "Gold", sharePercentage: 40, isActive: true },
        },
      }),
    );

    const fixedProfit = computeCatalogueEstimatedProfit({
      partnerProduct: { commissionType: "FIXED", commissionValue: 15.5 },
      partner: { defaultCommissionType: "PERCENTAGE", defaultCommissionValue: 25 },
      globalCommission,
      minContribution,
      product: baseProduct,
    });
    expect(fixedProfit).toBe(15.5);
    expect(fixedProfit).toBe(
      expectedNewOrderProfit({
        partnerProduct: { commissionType: "FIXED", commissionValue: 15.5 },
        partner: { defaultCommissionType: "PERCENTAGE", defaultCommissionValue: 25 },
      }),
    );
  });

  it("matches Nouvelle commande with partner admin override", () => {
    const profit = computeCatalogueEstimatedProfit({
      partnerProduct: { commissionType: null, commissionValue: null },
      partner: {
        defaultCommissionType: "PERCENTAGE",
        defaultCommissionValue: 35,
        performanceLevel: { id: "lvl-1", name: "Gold", sharePercentage: 50, isActive: true },
      },
      globalCommission,
      minContribution,
      product: baseProduct,
    });
    expect(profit).toBe(14); // 40 * 35% = 14
    expect(profit).toBe(
      expectedNewOrderProfit({
        partner: {
          defaultCommissionType: "PERCENTAGE",
          defaultCommissionValue: 35,
          performanceLevel: { id: "lvl-1", name: "Gold", sharePercentage: 50, isActive: true },
        },
      }),
    );
  });

  it("matches Nouvelle commande with active performance level", () => {
    const level = { id: "lvl-1", name: "Gold", sharePercentage: 42.5, isActive: true };
    const profit = computeCatalogueEstimatedProfit({
      partnerProduct: { commissionType: null, commissionValue: null },
      partner: {
        defaultCommissionType: null,
        defaultCommissionValue: null,
        performanceLevel: level,
      },
      globalCommission,
      minContribution,
      product: baseProduct,
    });
    expect(profit).toBe(17); // 40 * 42.5% = 17
    expect(profit).toBe(expectedNewOrderProfit({ partner: { performanceLevel: level } }));
  });

  it("matches Nouvelle commande with global default (including inactive level fallback)", () => {
    const inactiveLevel = { id: "lvl-1", name: "Gold", sharePercentage: 50, isActive: false };
    const profit = computeCatalogueEstimatedProfit({
      partnerProduct: { commissionType: null, commissionValue: null },
      partner: {
        defaultCommissionType: null,
        defaultCommissionValue: null,
        performanceLevel: inactiveLevel,
      },
      globalCommission,
      minContribution,
      product: baseProduct,
    });
    expect(profit).toBe(12); // 40 * 30% = 12
    expect(profit).toBe(expectedNewOrderProfit({ partner: { performanceLevel: inactiveLevel } }));
  });

  it("returns null for ineligible products (contribution <= minContribution) and zero earning", () => {
    // Contribution = 47 - (30 + 3 + 7) = 7.00 <= 7.00 -> ineligible
    const atThresholdProduct = {
      sellingPrice: 47,
      purchaseCost: 30,
      packagingCost: 3,
      deliveryCost: 7,
    };
    expect(
      computeCatalogueEstimatedProfit({
        partnerProduct: {},
        partner: {},
        globalCommission,
        minContribution,
        product: atThresholdProduct,
      }),
    ).toBeNull();
    expect(expectedNewOrderProfit({ product: atThresholdProduct })).toBeNull();

    // Explicit 0% override -> partnerEarning = 0 -> returns null
    expect(
      computeCatalogueEstimatedProfit({
        partnerProduct: { commissionType: "PERCENTAGE", commissionValue: 0 },
        partner: {},
        globalCommission,
        minContribution,
        product: baseProduct,
      }),
    ).toBeNull();
  });
});
