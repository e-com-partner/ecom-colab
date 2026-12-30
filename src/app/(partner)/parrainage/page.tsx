import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  Users,
  Award,
  Wallet,
  Clock,
  CheckCircle2,
  TrendingUp,
  History,
  ShieldCheck,
} from "lucide-react";
import { requireSession } from "@/lib/rbac";
import { formatMoney } from "@/lib/money";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getPartnerReferralDashboardData } from "@/modules/referrals/service";
import { isCommissionHeldForCostReview } from "@/modules/finance/referral-commissions";
import { ReferralLinkCard } from "./referral-link-card";
import { PartnerBreakdownModal } from "./partner-breakdown-modal";
import { getServerLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  const dict = getDictionary(locale);
  return { title: dict.partnerPortal.referrals.metaTitle };
}

export default async function PartnerReferralDashboardPage() {
  // 1. Strictly enforce PARTNER role
  const sessionUser = await requireSession(["PARTNER"]);

  // 2. Strict IDOR protection: only resolve data for the authenticated partner's session ID
  if (!sessionUser.partnerId) {
    redirect("/tableau-de-bord");
  }

  const locale = await getServerLocale();
  const dict = getDictionary(locale);
  const t = dict.partnerPortal.referrals;
  const dateLocale = locale === "ar" ? "ar-TN" : locale === "en" ? "en-GB" : "fr-FR";
  const currencySymbol = locale === "ar" ? "د.ت" : locale === "en" ? "TND" : "DT";
  const partnerId = sessionUser.partnerId;

  // 3. Fetch all dashboard data via domain service (encapsulates Prisma queries)
  const {
    linkData,
    levelData,
    thresholdSettings,
    pendingAmount,
    approvedAmount,
    paidAmount,
    attributions,
    commissions,
  } = await getPartnerReferralDashboardData(partnerId);

  // Calculate progress towards next level
  const currentLevel = levelData.level;
  const qualifiedCount = levelData.qualifiedCount;
  const ratePercentage = `${(levelData.rate.toNumber() * 100).toFixed(0)}%`;

  let nextTargetThreshold = thresholdSettings.level2Threshold;
  let nextLevelName = t.tierWithRate.replace("{level}", "2").replace("{rate}", "7");
  let progressPercent = 0;

  if (currentLevel === 1) {
    nextTargetThreshold = thresholdSettings.level2Threshold;
    nextLevelName = t.tierWithRate.replace("{level}", "2").replace("{rate}", "7");
    progressPercent = Math.min(100, Math.round((qualifiedCount / thresholdSettings.level2Threshold) * 100));
  } else if (currentLevel === 2) {
    nextTargetThreshold = thresholdSettings.level3Threshold;
    nextLevelName = t.tierWithRate.replace("{level}", "3").replace("{rate}", "15");
    progressPercent = Math.min(100, Math.round((qualifiedCount / thresholdSettings.level3Threshold) * 100));
  } else if (currentLevel === 3) {
    nextTargetThreshold = thresholdSettings.level4Threshold;
    nextLevelName = t.tierWithRate.replace("{level}", "4").replace("{rate}", "20");
    progressPercent = Math.min(100, Math.round((qualifiedCount / thresholdSettings.level4Threshold) * 100));
  } else if (currentLevel === 4) {
    nextTargetThreshold = thresholdSettings.level5Threshold;
    nextLevelName = t.tierWithRate.replace("{level}", "5").replace("{rate}", "30");
    progressPercent = Math.min(100, Math.round((qualifiedCount / thresholdSettings.level5Threshold) * 100));
  } else {
    progressPercent = 100;
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title={t.pageTitle}
        description={t.pageDesc}
      />

      {/* Top Section: Link Card & Referral Level Card */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Referral Link & Code Card */}
        <ReferralLinkCard code={linkData.code} url={linkData.url} />

        {/* Referral Level & Progress Card */}
        <Card className="shadow-soft flex flex-col justify-between">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-lg flex items-center gap-2 text-foreground">
                <Award className="h-5 w-5 shrink-0 text-amber-500" />
                {t.levelCardTitle}
              </CardTitle>
              <Badge variant="success" className="text-xs px-2.5 py-1 font-mono font-bold shrink-0">
                {t.levelBadge.replace("{level}", String(currentLevel)).replace("{rate}", ratePercentage)}
              </Badge>
            </div>
            <CardDescription>
              {t.levelCardDesc}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* 5-Levels Rates tier ladder */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs">
              <div
                className={`rounded-lg p-2 border transition-all ${
                  currentLevel === 1
                    ? "border-primary bg-primary/10 font-bold text-primary shadow-xs"
                    : "bg-muted/40 text-muted-foreground"
                }`}
              >
                <div className="text-[10px] uppercase tracking-wider">{t.tierName.replace("{level}", "1")}</div>
                <div className="text-base font-extrabold mt-0.5">3%</div>
                <div className="text-[10px] text-muted-foreground">{t.tierStart}</div>
              </div>

              <div
                className={`rounded-lg p-2 border transition-all ${
                  currentLevel === 2
                    ? "border-primary bg-primary/10 font-bold text-primary shadow-xs"
                    : "bg-muted/40 text-muted-foreground"
                }`}
              >
                <div className="text-[10px] uppercase tracking-wider">{t.tierName.replace("{level}", "2")}</div>
                <div className="text-base font-extrabold mt-0.5">7%</div>
                <div className="text-[10px] text-muted-foreground" dir="ltr">≥ {thresholdSettings.level2Threshold}</div>
              </div>

              <div
                className={`rounded-lg p-2 border transition-all ${
                  currentLevel === 3
                    ? "border-primary bg-primary/10 font-bold text-primary shadow-xs"
                    : "bg-muted/40 text-muted-foreground"
                }`}
              >
                <div className="text-[10px] uppercase tracking-wider">{t.tierName.replace("{level}", "3")}</div>
                <div className="text-base font-extrabold mt-0.5">15%</div>
                <div className="text-[10px] text-muted-foreground" dir="ltr">≥ {thresholdSettings.level3Threshold}</div>
              </div>

              <div
                className={`rounded-lg p-2 border transition-all ${
                  currentLevel === 4
                    ? "border-primary bg-primary/10 font-bold text-primary shadow-xs"
                    : "bg-muted/40 text-muted-foreground"
                }`}
              >
                <div className="text-[10px] uppercase tracking-wider">{t.tierName.replace("{level}", "4")}</div>
                <div className="text-base font-extrabold mt-0.5">20%</div>
                <div className="text-[10px] text-muted-foreground" dir="ltr">≥ {thresholdSettings.level4Threshold}</div>
              </div>

              <div
                className={`rounded-lg p-2 border transition-all ${
                  currentLevel === 5
                    ? "border-primary bg-primary/10 font-bold text-primary shadow-xs"
                    : "bg-muted/40 text-muted-foreground"
                }`}
              >
                <div className="text-[10px] uppercase tracking-wider">{t.tierName.replace("{level}", "5")}</div>
                <div className="text-base font-extrabold mt-0.5">30%</div>
                <div className="text-[10px] text-muted-foreground" dir="ltr">≥ {thresholdSettings.level5Threshold}</div>
              </div>
            </div>

            {/* Promotion Pending Notice */}
            {levelData.promotionPendingConfirmation && (
              <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 p-3 text-xs text-amber-800 flex items-center gap-2">
                <Clock className="h-4 w-4 text-amber-600 shrink-0" />
                <span>
                  {t.promotionPendingNotice.replace("{level}", String(levelData.eligibleLevel))}
                </span>
              </div>
            )}

            {/* Progression toward next level */}
            {currentLevel < 5 ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs font-medium">
                  <span className="text-muted-foreground">
                    {t.progressionToLabel} <strong className="text-foreground">{nextLevelName}</strong> :
                  </span>
                  <span className="font-mono font-bold text-foreground">
                    {t.qualifiedProgressCount
                      .replace("{count}", String(qualifiedCount))
                      .replace("{target}", String(nextTargetThreshold))
                      .replace("{percent}", String(progressPercent))}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-primary transition-all duration-500 rounded-full"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {t.remainingReferralsNotice.replace("{count}", String(Math.max(0, nextTargetThreshold - qualifiedCount)))}
                </p>
              </div>
            ) : (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>
                  {t.maxTierReachedNotice.replace("{rate}", ratePercentage)}
                </span>
              </div>
            )}

            <div className="text-[11px] text-muted-foreground border-t pt-3 flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span>{t.levelPermanenceNote}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Commission Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-4 shadow-soft">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-warning-100 p-2.5 text-warning-700">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t.pendingEligibleCommissions}</p>
              <p className="text-xl font-bold text-foreground" dir="ltr">
                {formatMoney(pendingAmount, { currency: currencySymbol })}
              </p>
            </div>
          </div>
        </Card>

        <Card className="p-4 shadow-soft">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-info-100 p-2.5 text-info-700">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t.approvedCommissions}</p>
              <p className="text-xl font-bold text-foreground" dir="ltr">
                {formatMoney(approvedAmount, { currency: currencySymbol })}
              </p>
            </div>
          </div>
        </Card>

        <Card className="p-4 shadow-soft">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-success-100 p-2.5 text-success-700">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t.paidCommissions}</p>
              <p className="text-xl font-bold text-success-700" dir="ltr">
                {formatMoney(paidAmount, { currency: currencySymbol })}
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Referred Partners Table */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              {t.referredPartnersTitle.replace("{count}", String(attributions.length))}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t.referredPartnersDesc}
            </p>
          </div>
        </div>

        {attributions.length === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
            <Users className="mx-auto h-8 w-8 text-muted-foreground/50 mb-2" />
            <p className="text-sm font-medium">{t.noReferralsTitle}</p>
            <p className="text-xs text-muted-foreground mt-1">
              {t.noReferralsDesc}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border bg-card shadow-soft">
            <table className="w-full text-start text-xs">
              <thead className="bg-muted/50 border-b font-semibold text-muted-foreground">
                <tr>
                  <th className="p-3 text-start">{t.colReferredPartner}</th>
                  <th className="p-3 text-start">{t.colSignupDate}</th>
                  <th className="p-3 text-start">{t.colQualificationStatus}</th>
                  <th className="p-3 text-start">{t.colQualifyingOrder}</th>
                  <th className="p-3 text-start">{t.colQualificationDate}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {attributions.map((a) => {
                  const isQualified = a.status === "QUALIFIED";
                  return (
                    <tr key={a.id} className="hover:bg-muted/50 transition-colors">
                      <td className="p-3 font-medium">
                        <span className="font-semibold text-foreground">
                          {a.referredPartner.displayName}
                        </span>
                        <span className="ms-1 font-mono text-[11px] text-muted-foreground" dir="ltr">
                          ({a.referredPartner.code})
                        </span>
                      </td>

                      <td className="p-3 text-muted-foreground">
                        {new Date(a.createdAt).toLocaleDateString(dateLocale, {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>

                      <td className="p-3">
                        <Badge
                          variant={isQualified ? "success" : "warning"}
                          className="text-[11px] gap-1 font-normal"
                        >
                          {isQualified ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" />
                              {t.statusQualified}
                            </>
                          ) : (
                            <>
                              <Clock className="h-3 w-3" />
                              {t.statusWaitingFirstOrder}
                            </>
                          )}
                        </Badge>
                      </td>

                      <td className="p-3 font-mono">
                        {a.qualifyingOrderId ? (
                          <span className="rounded bg-muted px-1.5 py-0.5 text-[11px]" dir="ltr">
                            {a.qualifyingOrderId}
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-[11px] font-sans">
                            {t.noQualifyingOrderYet}
                          </span>
                        )}
                      </td>

                      <td className="p-3 text-muted-foreground">
                        {a.qualifiedAt
                          ? new Date(a.qualifiedAt).toLocaleDateString(dateLocale, {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })
                          : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Commission History Table */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
              <History className="h-5 w-5 text-primary" />
              {t.commissionHistoryTitle.replace("{count}", String(commissions.length))}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t.commissionHistoryDesc}
            </p>
          </div>
        </div>

        {commissions.length === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
            <Wallet className="mx-auto h-8 w-8 text-muted-foreground/50 mb-2" />
            <p className="text-sm font-medium">{t.noCommissionsTitle}</p>
            <p className="text-xs text-muted-foreground mt-1">
              {t.noCommissionsDesc}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border bg-card shadow-soft">
            <table className="w-full text-start text-xs">
              <thead className="bg-muted/50 border-b font-semibold text-muted-foreground">
                <tr>
                  <th className="p-3 text-start">{t.colDate}</th>
                  <th className="p-3 text-start">{t.colGenerator}</th>
                  <th className="p-3 text-start">{t.colSourceOrder}</th>
                  <th className="p-3 text-start">{t.colNetAmount}</th>
                  <th className="p-3 text-start">{t.colCommissionStatus}</th>
                  <th className="p-3 text-start">{t.colTransparency}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {commissions.map((c) => {
                  const isPaid = c.status === "PAID";
                  const isApproved = c.status === "APPROVED_FOR_PAYMENT";
                  const isEligible = c.status === "ELIGIBLE";
                  const isPending = c.status === "PENDING_VERIFICATION";
                  const isRejected = c.status === "REJECTED";

                  const badgeVariant = isPaid
                    ? "success"
                    : isApproved
                      ? "info"
                      : isEligible
                        ? "info"
                        : isPending
                          ? "warning"
                          : isRejected
                            ? "destructive"
                            : "secondary";

                  const statusLabel = isPaid
                    ? t.commStatusPaid
                    : isApproved
                      ? t.commStatusApproved
                      : isEligible
                        ? t.commStatusEligible
                        : isPending
                          ? t.commStatusPending
                          : isRejected
                            ? t.commStatusRejected
                            : t.commStatusReversed;

                  return (
                    <tr key={c.id} className="hover:bg-muted/50 transition-colors">
                      <td className="p-3 text-muted-foreground">
                        {new Date(c.createdAt).toLocaleDateString(dateLocale, {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>

                      <td className="p-3 font-medium">
                        <span className="font-semibold text-foreground">
                          {c.attribution.referredPartner.displayName}
                        </span>
                        <span className="ms-1 font-mono text-[11px] text-muted-foreground" dir="ltr">
                          ({c.attribution.referredPartner.code})
                        </span>
                      </td>

                      <td className="p-3 font-mono">
                        {c.orderId ? (
                          <span className="rounded bg-muted px-1.5 py-0.5 text-[11px]" dir="ltr">
                            {c.orderId}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>

                      <td className="p-3 font-mono font-bold text-foreground text-sm" dir="ltr">
                        {formatMoney(c.amount, { currency: currencySymbol })}
                      </td>

                      <td className="p-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant={badgeVariant} className="text-[11px] font-normal">
                            {statusLabel}
                          </Badge>
                          {isCommissionHeldForCostReview(c.calculationDetails) && (
                            <span className="text-[10px] text-warning-700">
                              {locale === "ar"
                                ? "مراجعة التكاليف"
                                : locale === "en"
                                  ? "Cost review"
                                  : "Vérif. coûts"}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="p-3">
                        <PartnerBreakdownModal
                          commissionId={c.id}
                          orderId={c.orderId}
                          amount={c.amount.toString()}
                          currency={c.currency}
                          calculationDetails={c.calculationDetails}
                          referredName={`${c.attribution.referredPartner.displayName} (${c.attribution.referredPartner.code})`}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
