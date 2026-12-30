import { Prisma, type CommissionType } from "@prisma/client";
import type Decimal from "decimal.js";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import {
  calculateOrderContribution,
  resolveContributionRate,
  type LevelInput,
} from "@/modules/finance/contribution-engine";

export const CATALOGUE_PAGE_SIZE = 12;

export type PartnerCatalogueFilters = {
  categoryId?: string;
  badge?: "WINNING" | "NEW" | "RECOMMENDED";
  search?: string;
  page?: number;
  pageSize?: number;
};

function buildAssignedProductWhere(
  partnerId: string,
  filters: PartnerCatalogueFilters,
): Prisma.PartnerProductWhereInput {
  const { categoryId, badge, search } = filters;

  const productWhere: Prisma.ProductWhereInput = {
    status: { in: ["ACTIVE", "OUT_OF_STOCK"] },
    OR: [
      { categoryId: null },
      { categoryRef: { isActive: true } },
    ],
    AND: [
      categoryId
        ? {
            OR: [
              { categoryId },
              { category: categoryId },
              { categoryRef: { id: categoryId } },
              { categoryRef: { slug: categoryId } },
            ],
          }
        : {},
      badge === "WINNING" ? { isWinning: true } : {},
      badge === "NEW" ? { isNew: true } : {},
      badge === "RECOMMENDED" ? { isRecommended: true } : {},
      search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { description: { contains: search, mode: "insensitive" } },
            ],
          }
        : {},
    ],
  };

  return {
    partnerId,
    status: "ACTIVE",
    product: productWhere,
  };
}

const assignedProductCardSelect = {
  partnerId: true,
  productId: true,
  status: true,
  assignedAt: true,
  commissionType: true,
  commissionValue: true,
  product: {
    select: {
      id: true,
      name: true,
      description: true,
      sellingPrice: true,
      purchaseCost: true,
      packagingCost: true,
      deliveryCost: true,
      status: true,
      isWinning: true,
      isRecommended: true,
      isNew: true,
      categoryRef: {
        select: {
          id: true,
          name: true,
          nameAr: true,
          icon: true,
        },
      },
      media: {
        select: {
          id: true,
          type: true,
          googleDriveUrl: true,
          title: true,
          sortOrder: true,
        },
        orderBy: { sortOrder: "asc" as const },
      },
      marketingAssets: {
        select: { id: true, kind: true, title: true },
        orderBy: [{ kind: "asc" as const }, { sortOrder: "asc" as const }],
      },
    },
  },
} satisfies Prisma.PartnerProductSelect;

/**
 * Partner-facing catalogue: ONLY products actively assigned to the partner.
 * Enforced server-side — never trust IDs from the URL.
 * Automatically hides products belonging to inactive categories.
 */
export async function listAssignedProducts(
  partnerId: string,
  filters: PartnerCatalogueFilters = {},
) {
  const where = buildAssignedProductWhere(partnerId, filters);
  const page = filters.page ? Math.max(1, filters.page) : undefined;
  const pageSize = filters.pageSize ?? CATALOGUE_PAGE_SIZE;

  return prisma.partnerProduct.findMany({
    where,
    orderBy: { assignedAt: "desc" },
    ...(page ? { skip: (page - 1) * pageSize, take: pageSize } : {}),
    select: assignedProductCardSelect,
  });
}

/**
 * Paginated partner catalogue query returning items + total page count.
 */
export async function listAssignedProductsPage(
  partnerId: string,
  filters: PartnerCatalogueFilters = {},
) {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = filters.pageSize ?? CATALOGUE_PAGE_SIZE;
  const where = buildAssignedProductWhere(partnerId, filters);

  const [total, items] = await Promise.all([
    prisma.partnerProduct.count({ where }),
    prisma.partnerProduct.findMany({
      where,
      orderBy: { assignedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: assignedProductCardSelect,
    }),
  ]);

  return {
    items,
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

/**
 * Returns active categories with their assigned product counts for the given partner,
 * as well as overall stats for winning, new, and recommended badges.
 */
export async function getPartnerCatalogueStats(partnerId: string) {
  const [categories, assignedProducts] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        nameAr: true,
        slug: true,
        icon: true,
        imageUrl: true,
        displayOrder: true,
      },
    }),
    prisma.partnerProduct.findMany({
      where: {
        partnerId,
        status: "ACTIVE",
        product: {
          status: { in: ["ACTIVE", "OUT_OF_STOCK"] },
          OR: [{ categoryId: null }, { categoryRef: { isActive: true } }],
        },
      },
      select: {
        product: {
          select: {
            id: true,
            categoryId: true,
            category: true,
            isWinning: true,
            isNew: true,
            isRecommended: true,
          },
        },
      },
    }),
  ]);

  const categoryCounts: Record<string, number> = {};
  let totalAssigned = 0;
  let winningCount = 0;
  let newCount = 0;
  let recommendedCount = 0;

  for (const item of assignedProducts) {
    totalAssigned++;
    const p = item.product;
    if (p.isWinning) winningCount++;
    if (p.isNew) newCount++;
    if (p.isRecommended) recommendedCount++;
  }

  const categoriesWithCounts = categories.map((cat) => {
    const matchingCount = assignedProducts.filter((item) => {
      const p = item.product;
      return (
        p.categoryId === cat.id ||
        p.category === cat.id ||
        (cat.slug && p.category === cat.slug) ||
        p.category === cat.name
      );
    }).length;

    return {
      ...cat,
      productCount: matchingCount,
    };
  });

  return {
    totalAssigned,
    winningCount,
    newCount,
    recommendedCount,
    categories: categoriesWithCounts,
  };
}

/**
 * ACTIVE assignments a partner may order from, with the commission inputs
 * (assignment → partner → product → global) the order form needs.
 */
export async function listOrderableAssignments(partnerId: string) {
  return prisma.partnerProduct.findMany({
    where: { partnerId, status: "ACTIVE" },
    orderBy: { assignedAt: "desc" },
    include: { product: true },
  });
}

/** Single product view for a partner — 404 unless assigned and active. */
export async function getAssignedProduct(partnerId: string, productId: string) {
  const assignment = await prisma.partnerProduct.findUnique({
    where: { partnerId_productId: { partnerId, productId } },
    include: {
      product: {
        include: {
          categoryRef: true,
          media: { orderBy: { sortOrder: "asc" } },
          marketingAssets: { orderBy: [{ kind: "asc" }, { sortOrder: "asc" }] },
        },
      },
    },
  });
  if (
    !assignment ||
    assignment.status !== "ACTIVE" ||
    (assignment.product.status !== "ACTIVE" && assignment.product.status !== "OUT_OF_STOCK")
  ) {
    notFound();
  }
  return assignment;
}

/**
 * Computes the partner's estimated profit for a 1-item delivered order
 * using the canonical contribution engine (without confirmation service).
 * Returns null when the contribution does not exceed the minimum threshold
 * or when the partner earning is zero/negative.
 */
export function computeCatalogueEstimatedProfit(params: {
  partnerProduct: {
    commissionType?: CommissionType | null;
    commissionValue?: Decimal | number | string | null;
  };
  partner: {
    defaultCommissionType?: CommissionType | null;
    defaultCommissionValue?: Decimal | number | string | null;
    performanceLevel?: LevelInput;
  };
  globalCommission: {
    commissionType?: CommissionType;
    commissionValue?: Decimal | number | string;
  };
  minContribution: Decimal | number | string;
  product: {
    sellingPrice: Decimal | number | string;
    purchaseCost: Decimal | number | string;
    packagingCost: Decimal | number | string;
    deliveryCost: Decimal | number | string;
  };
}): number | null {
  const rateRule = resolveContributionRate({
    partnerProduct: params.partnerProduct,
    partner: {
      commissionType: params.partner.defaultCommissionType,
      commissionValue: params.partner.defaultCommissionValue,
    },
    performanceLevel: params.partner.performanceLevel,
    global: params.globalCommission,
  });

  const calc = calculateOrderContribution({
    sellingPrice: params.product.sellingPrice,
    quantity: 1,
    purchaseCost: params.product.purchaseCost,
    packagingCost: params.product.packagingCost,
    deliveryCost: params.product.deliveryCost,
    discount: 0,
    minContributionThreshold: params.minContribution,
    rateRule,
  });

  if (!calc.isEligible || calc.partnerEarning.lte(0)) {
    return null;
  }

  return calc.partnerEarning.toNumber();
}
