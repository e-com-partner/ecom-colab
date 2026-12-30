import type { Metadata } from "next";
import { requireSession } from "@/lib/rbac";
import { getGlobalCommission, getMinOrderContribution } from "@/modules/settings/service";
import { getConfirmationPricing } from "@/modules/confirmation/pricing";
import { resolveContributionRate } from "@/modules/finance/contribution-engine";
import { getPartnerById } from "@/modules/partners/queries";
import { listOrderableAssignments } from "@/modules/products/partner-catalogue";
import { getServerLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { formatMoney } from "@/lib/money";
import { OrderForm } from "./order-form";

export const metadata: Metadata = { title: "Nouvelle commande" };

export default async function NewOrderPage() {
  const user = await requireSession(["PARTNER"]);
  const locale = await getServerLocale();
  const dict = getDictionary(locale);
  const o = dict.orders;
  const partner = await getPartnerById(user.partnerId!);

  const assignments = await listOrderableAssignments(partner.id);

  const [globalCommission, minContribution, confirmationPricing] = await Promise.all([
    getGlobalCommission(),
    getMinOrderContribution(),
    getConfirmationPricing(),
  ]);

  const products = assignments
    .filter((a) => a.product.status === "ACTIVE" || a.product.status === "OUT_OF_STOCK")
    .map((a) => {
      const rule = resolveContributionRate({
        partnerProduct: {
          commissionType: a.commissionType,
          commissionValue: a.commissionValue,
        },
        partner: {
          commissionType: partner.defaultCommissionType,
          commissionValue: partner.defaultCommissionValue,
        },
        performanceLevel: partner.performanceLevel,
        global: globalCommission,
      });
      return {
        id: a.product.id,
        name: a.product.name,
        description: a.product.description,
        sellingPrice: Number(a.product.sellingPrice),
        purchaseCost: Number(a.product.purchaseCost),
        packagingCost: Number(a.product.packagingCost),
        deliveryCost: Number(a.product.deliveryCost),
        stockQuantity: a.product.stockQuantity,
        commissionType: rule.type,
        commissionValue: Number(rule.rate),
        commissionSource: rule.source,
        performanceLevelId: rule.performanceLevelId,
        performanceLevelName: rule.performanceLevelName,
      };
    });

  const currencySymbol = locale === "ar" ? "د.ت" : locale === "en" ? "TND" : "DT";
  const first = products[0];
  const firstRateLabel = first
    ? first.commissionType === "PERCENTAGE"
      ? `${first.commissionValue}%`
      : formatMoney(first.commissionValue, { currency: currencySymbol })
    : "";
  const firstSourceLabel = first
    ? first.commissionSource === "PARTNER_PRODUCT"
      ? o.sourceProduct
      : first.commissionSource === "PARTNER"
        ? o.sourcePartner
        : first.commissionSource === "PERFORMANCE_LEVEL"
          ? o.sourceLevel.replace("{level}", first.performanceLevelName ?? "")
          : o.sourceDefault
    : "";
  const ruleHint = first ? ` ${firstRateLabel} (${firstSourceLabel}).` : "";

  const ruleChain = [
    o.ruleProductOverride,
    o.rulePartnerOverride,
    o.rulePerformanceTier,
    o.ruleGlobalDefault.replace("{rate}", String(globalCommission.commissionValue)),
  ].join(" → ");

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{o.newOrderTitle}</h1>
        <p className="text-sm text-muted-foreground">
          {o.newOrderPageSubtitle}
        </p>
      </div>
      {products.length === 0 ? (
        <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          {o.noAssignedProductsDesc}
        </div>
      ) : (
        <OrderForm
          products={products}
          minContribution={minContribution}
          confirmationServiceFee={confirmationPricing.serviceFee.toNumber()}
        />
      )}
      <p className="text-xs text-muted-foreground">
        {o.estimationFootnote
          .replace("{rule}", ruleChain)
          .replace("{threshold}", formatMoney(minContribution, { currency: currencySymbol }))}
        {ruleHint}
      </p>
    </div>
  );
}
