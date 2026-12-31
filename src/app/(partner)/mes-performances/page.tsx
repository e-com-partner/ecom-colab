import type { Metadata } from "next";
import { requireSession } from "@/lib/rbac";
import { getPartnerPerformanceData } from "@/modules/analytics/partner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { formatPrice } from "@/lib/money";
import { resolvePerformancePeriod } from "@/lib/tunis-date";
import { BarChart3, TrendingUp, RotateCcw, Wallet, Percent } from "lucide-react";
import { PartnerProductPerfTable } from "./product-perf-table";
import { PartnerPeriodFilter } from "./period-filter";
import { getServerLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionaries";

export const metadata: Metadata = { title: "Mes Performances" };
export const dynamic = "force-dynamic";

const LTR_STYLE = { direction: "ltr", unicodeBidi: "isolate" } as const;

export default async function MesPerformancesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const user = await requireSession(["PARTNER"]);
  const locale = await getServerLocale();
  const dict = getDictionary(locale);
  const t = dict.performances;
  const currencySymbol = dict.common.currency;

  if (!user.partnerId) {
    return (
      <div className="p-6 font-medium text-destructive">
        {locale === "ar"
          ? "الحساب غير مهيأ."
          : locale === "en"
            ? "Account not configured."
            : "Compte non configuré."}
      </div>
    );
  }

  const period = resolvePerformancePeriod({
    preset: typeof sp.preset === "string" ? sp.preset : undefined,
    from: typeof sp.from === "string" ? sp.from : undefined,
    to: typeof sp.to === "string" ? sp.to : undefined,
  });

  const data = await getPartnerPerformanceData(
    user.partnerId,
    period.from || period.to
      ? { from: period.from || undefined, to: period.to || undefined }
      : undefined,
  );

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
        <p className="text-sm text-muted-foreground">{t.subtitle}</p>
      </div>

      <PartnerPeriodFilter
        preset={period.preset}
        from={period.from}
        to={period.to}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {dict.dashboard.totalOrders}
            </CardTitle>
            <BarChart3 className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              <bdi dir="ltr" style={LTR_STYLE}>
                {data.orders.total}
              </bdi>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              <bdi dir="ltr" style={LTR_STYLE}>
                {data.orders.delivered}
              </bdi>{" "}
              {locale === "ar"
                ? "تم تسليمها بنجاح"
                : locale === "en"
                  ? "successfully delivered"
                  : "livrées avec succès"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t.globalDeliveryRate}
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              <bdi dir="ltr" style={LTR_STYLE}>
                {data.orders.deliveryRate}%
              </bdi>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {locale === "ar"
                ? "نسبة النجاح للطلبات المنجزة"
                : locale === "en"
                  ? "Success ratio on completed orders"
                  : "Ratio de succès sur commandes abouties"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t.returnRate}
            </CardTitle>
            <RotateCcw className="h-4 w-4 text-rose-600 shrink-0" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              <bdi dir="ltr" style={LTR_STYLE}>
                {data.orders.returnRate}%
              </bdi>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              <bdi dir="ltr" style={LTR_STYLE}>
                {data.orders.returnedOrRefused}
              </bdi>{" "}
              {locale === "ar"
                ? "طلبات غير منجزة"
                : locale === "en"
                  ? "unsuccessful orders"
                  : "commandes non abouties"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t.deliveredVolume}
            </CardTitle>
            <Percent className="h-4 w-4 text-violet-600 shrink-0" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              <bdi dir="ltr" style={LTR_STYLE}>
                {formatPrice(data.commercial.turnover)} {currencySymbol}
              </bdi>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {locale === "ar"
                ? "متوسط السلة: "
                : locale === "en"
                  ? "Avg basket: "
                  : "Panier moyen : "}
              <bdi dir="ltr" style={LTR_STYLE}>
                {formatPrice(data.commercial.averageBasket)} {currencySymbol}
              </bdi>{" "}
              ·{" "}
              <bdi dir="ltr" style={LTR_STYLE}>
                {data.commercial.unitsSold}
              </bdi>{" "}
              {locale === "ar" ? "وحدة" : locale === "en" ? "units" : "unités"}
            </p>
          </CardContent>
        </Card>

        <Card data-testid="perf-wallet-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {locale === "ar"
                ? "الأرباح المتراكمة"
                : locale === "en"
                  ? "Cumulative earnings"
                  : "Gains cumulés"}
            </CardTitle>
            <Wallet className="h-4 w-4 text-blue-600 shrink-0" aria-hidden="true" />
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-2xl font-bold">
              <bdi dir="ltr" style={LTR_STYLE}>
                {formatPrice(data.wallet.totalEarned)} {currencySymbol}
              </bdi>
            </div>
            <p className="text-xs text-muted-foreground">
              <bdi dir="ltr" style={LTR_STYLE}>
                {formatPrice(data.wallet.availableBalance)} {currencySymbol}
              </bdi>{" "}
              {locale === "ar"
                ? "متاح للسحب"
                : locale === "en"
                  ? "available"
                  : "disponible"}
            </p>
            <p className="text-[11px] text-muted-foreground/90" data-testid="perf-wallet-global-note">
              {t.walletGlobalNotice}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-medium">{t.productRanking}</CardTitle>
        </CardHeader>
        <CardContent>
          {data.productPerformances.length === 0 ? (
            <EmptyState
              title={
                locale === "ar"
                  ? "لا توجد مبيعات منتجات"
                  : locale === "en"
                    ? "No product sales"
                    : "Aucune vente de produit"
              }
              description={
                locale === "ar"
                  ? "ستظهر إحصائيات كل منتج هنا عند وجود طلبات مطابقة للفترة."
                  : locale === "en"
                    ? "Statistics per product will appear here for matching orders."
                    : "Les statistiques par produit apparaîtront ici dès que des commandes correspondent."
              }
            />
          ) : (
            <PartnerProductPerfTable items={data.productPerformances} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
