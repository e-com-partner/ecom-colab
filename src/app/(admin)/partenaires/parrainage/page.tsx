import type { Metadata } from "next";
import {
  Users,
  Link as LinkIcon,
  CheckCircle2,
  Clock,
  Wallet,
  Award,
  History,
} from "lucide-react";
import { requireSession } from "@/lib/rbac";
import { formatMoney } from "@/lib/money";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getAdminReferralDashboardData } from "@/modules/referrals/service";
import { ApprovalQueueTable } from "./approval-queue";
import { PaymentQueueTable } from "./payment-queue";
import { PromotionQueueTable } from "./promotion-queue";
import { CalculationBreakdownModal } from "./breakdown-modal";
import { ReferralSettingsForm } from "./referral-settings-form";
import { getServerLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionaries";

export const metadata: Metadata = {
  title: "Hub Parrainage & Commissions | Administration",
};

export default async function AdminReferralHubPage() {
  // 1. Strictly enforce SUPER_ADMIN or ADMIN role
  await requireSession(["SUPER_ADMIN", "ADMIN"]);
  const locale = await getServerLocale();
  const dict = getDictionary(locale);
  const h = dict.adminReferralHub;
  const intlLocale = locale === "ar" ? "ar-TN" : locale === "en" ? "en-US" : "fr-FR";
  const formatReferralDate = (value: string | Date, opts?: Intl.DateTimeFormatOptions) =>
    new Date(value).toLocaleDateString(
      intlLocale,
      opts ?? { day: "2-digit", month: "short", year: "numeric" },
    );

  // 2. Fetch all hub data via domain service (encapsulates Prisma queries)
  const {
    metrics,
    attributions,
    promotionCandidates,
    approvalQueueItems,
    paymentQueueItems,
    historicalCommissions,
    thresholds,
  } = await getAdminReferralDashboardData();

  const {
    activeLinksCount,
    totalAttributionsCount,
    qualifiedReferralsCount,
    pendingApprovalCount,
    totalPaidAmount,
  } = metrics;

  return (
    <div className="space-y-8">
      <PageHeader
        title={h.title}
        description={h.subtitle}
      />

      {/* Overview Metrics Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="p-4 shadow-soft">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-primary/10 p-2 text-primary">
              <LinkIcon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{h.activeLinks}</p>
              <p className="text-xl font-bold text-foreground">{activeLinksCount}</p>
            </div>
          </div>
        </Card>

        <Card className="p-4 shadow-soft">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-info-100 p-2 text-info-700">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{h.totalAttributions}</p>
              <p className="text-xl font-bold text-foreground">{totalAttributionsCount}</p>
            </div>
          </div>
        </Card>

        <Card className="p-4 shadow-soft">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-success-100 p-2 text-success-700">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{h.qualifiedReferrals}</p>
              <p className="text-xl font-bold text-foreground">{qualifiedReferralsCount}</p>
            </div>
          </div>
        </Card>

        <Card className="p-4 shadow-soft">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-warning-100 p-2 text-warning-700">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{h.pendingApproval}</p>
              <p className="text-xl font-bold text-foreground">{pendingApprovalCount}</p>
            </div>
          </div>
        </Card>

        <Card className="p-4 shadow-soft">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-emerald-100 p-2 text-emerald-700">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{h.totalPaidCommissions}</p>
              <p className="text-xl font-bold text-foreground">
                {formatMoney(totalPaidAmount)}
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Settings Form */}
      <ReferralSettingsForm
        initialSettings={{
          level2Threshold: thresholds.level2Threshold,
          level3Threshold: thresholds.level3Threshold,
          level4Threshold: thresholds.level4Threshold,
          level5Threshold: thresholds.level5Threshold,
          requiredOrdersToQualify: thresholds.requiredOrdersToQualify,
        }}
      />

      {/* 1. Commission Approval Queue */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
              <Clock className="h-5 w-5 text-warning-600" />
              {locale === "ar"
                ? `قائمة الموافقة على العمولات (${approvalQueueItems.length})`
                : locale === "en"
                  ? `Commission Approval Queue (${approvalQueueItems.length})`
                  : `File d'approbation des commissions (${approvalQueueItems.length})`}
            </h2>
            <p className="text-xs text-muted-foreground">
              {locale === "ar"
                ? "يتم إنشاء العمولات عند التسليم (DELIVERED) وتظل الموافقة والدفع محظورَين حتى تسوية ربح الشريك (AVAILABLE) واكتمال بيانات التكلفة."
                : locale === "en"
                  ? "Commissions are created on DELIVERED and held until the partner earning settles to AVAILABLE and cost data is complete."
                  : "Commissions créées à la livraison (DELIVERED) et bloquées jusqu'au règlement (AVAILABLE) et validation des coûts."}
            </p>
          </div>
        </div>
        <ApprovalQueueTable items={approvalQueueItems} />
      </section>

      {/* 2. Payment Queue */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
              <Wallet className="h-5 w-5 text-primary" />
              {h.paymentQueueTitle.replace("{count}", String(paymentQueueItems.length))}
            </h2>
            <p className="text-xs text-muted-foreground">
              {h.paymentQueueDesc}
            </p>
          </div>
        </div>
        <PaymentQueueTable items={paymentQueueItems} />
      </section>

      {/* 3. Partner Promotion Queue */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
              <Award className="h-5 w-5 text-amber-600" />
              {h.promotionQueueTitle.replace("{count}", String(promotionCandidates.length))}
            </h2>
            <p className="text-xs text-muted-foreground">
              {h.promotionQueueDesc
                .replace("{l2}", String(thresholds.level2Threshold))
                .replace("{l3}", String(thresholds.level3Threshold))
                .replace("{l4}", String(thresholds.level4Threshold))
                .replace("{l5}", String(thresholds.level5Threshold))}
            </p>
          </div>
        </div>
        <PromotionQueueTable candidates={promotionCandidates} />
      </section>

      {/* 4. Attributions List */}
      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            {h.attributionsTitle.replace("{count}", String(attributions.length))}
          </h2>
          <p className="text-xs text-muted-foreground">
            {h.attributionsDesc}
          </p>
        </div>

        {attributions.length === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
            <p className="text-sm">{h.noAttributions}</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border bg-card shadow-soft">
            <table className="w-full text-start text-xs">
              <thead className="bg-muted/50 border-b font-semibold text-muted-foreground">
                <tr>
                  <th className="p-3">{h.colReferrer}</th>
                  <th className="p-3">{h.colReferred}</th>
                  <th className="p-3">{h.colStatus}</th>
                  <th className="p-3">{h.colQualifyingOrder}</th>
                  <th className="p-3">{h.colQualificationDate}</th>
                  <th className="p-3">{h.colCreatedAt}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {attributions.map((a) => {
                  const isQualified = a.status === "QUALIFIED";
                  return (
                    <tr key={a.id} className="hover:bg-muted/50 transition-colors">
                      <td className="p-3 font-medium">
                        <span className="font-semibold text-foreground">
                          {a.referrerPartner.displayName}
                        </span>
                        <span className="ml-1 font-mono text-[11px] text-muted-foreground">
                          ({a.referrerPartner.code})
                        </span>
                      </td>
                      <td className="p-3">
                        <span className="text-foreground">
                          {a.referredPartner.displayName}
                        </span>
                        <span className="ml-1 font-mono text-[11px] text-muted-foreground">
                          ({a.referredPartner.code})
                        </span>
                      </td>
                      <td className="p-3">
                        <Badge
                          variant={isQualified ? "success" : "secondary"}
                          className="text-[11px] font-normal"
                        >
                          {isQualified ? h.statusQualified : h.statusPending}
                        </Badge>
                      </td>
                      <td className="p-3 font-mono">
                        {a.qualifyingOrderId ? (
                          <span className="rounded bg-muted px-1.5 py-0.5 text-[11px]">
                            {a.qualifyingOrderId}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="p-3 text-muted-foreground">
                        {a.qualifiedAt ? formatReferralDate(a.qualifiedAt) : "—"}
                      </td>
                      <td className="p-3 text-muted-foreground">
                        {formatReferralDate(a.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 5. Historical Ledger / Payout Log */}
      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
            <History className="h-5 w-5 text-primary" />
            {h.historyTitle.replace("{count}", String(historicalCommissions.length))}
          </h2>
          <p className="text-xs text-muted-foreground">
            {h.historyDesc}
          </p>
        </div>

        {historicalCommissions.length === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
            <p className="text-sm">{h.noHistory}</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border bg-card shadow-soft">
            <table className="w-full text-start text-xs">
              <thead className="bg-muted/50 border-b font-semibold text-muted-foreground">
                <tr>
                  <th className="p-3">{h.colBeneficiary}</th>
                  <th className="p-3">{h.colReferred}</th>
                  <th className="p-3">{h.colNetAmount}</th>
                  <th className="p-3">{h.colFinalStatus}</th>
                  <th className="p-3">{h.colAuditRef}</th>
                  <th className="p-3">{h.colUpdatedAt}</th>
                  <th className="p-3">{h.colCalcDetails}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {historicalCommissions.map((hc) => {
                  const isPaid = hc.status === "PAID";
                  const isRejected = hc.status === "REJECTED";
                  const isReversed = hc.status === "REVERSED";

                  return (
                    <tr key={hc.id} className="hover:bg-muted/50 transition-colors">
                      <td className="p-3 font-medium">
                        <span className="font-semibold text-foreground">
                          {hc.referrerPartner.displayName}
                        </span>
                        <span className="ml-1 font-mono text-[11px] text-muted-foreground">
                          ({hc.referrerPartner.code})
                        </span>
                      </td>

                      <td className="p-3">
                        <span className="text-foreground">
                          {hc.attribution.referredPartner.displayName}
                        </span>
                      </td>

                      <td className="p-3 font-mono font-bold text-foreground">
                        {formatMoney(hc.amount, { currency: hc.currency })}
                      </td>

                      <td className="p-3">
                        <Badge
                          variant={
                            isPaid
                              ? "success"
                              : isRejected
                                ? "destructive"
                                : "warning"
                          }
                          className="text-[11px] font-normal"
                        >
                          {isPaid ? h.statusPaid : isRejected ? h.statusRejected : h.statusReversed}
                        </Badge>
                      </td>

                      <td className="p-3">
                        {isPaid && (
                          <div className="space-y-0.5">
                            <span className="font-mono text-xs text-foreground">
                              {hc.paidAt
                                ? h.paidOn.replace("{date}", formatReferralDate(hc.paidAt, { day: "2-digit", month: "2-digit", year: "numeric" }))
                                : h.paidValidated}
                            </span>
                            {hc.paidById && (
                              <p className="text-[10px] text-muted-foreground">
                                {h.byActor.replace("{actor}", hc.paidById)}
                              </p>
                            )}
                          </div>
                        )}
                        {isRejected && (
                          <div className="space-y-0.5 text-danger-700">
                            <span className="font-medium">{h.reasonPrefix} </span>
                            <span className="italic">{hc.rejectionReason || h.unspecifiedReason}</span>
                          </div>
                        )}
                        {isReversed && (
                          <span className="text-muted-foreground italic">
                            {h.commissionReversed}
                          </span>
                        )}
                      </td>

                      <td className="p-3 text-muted-foreground">
                        {formatReferralDate(hc.updatedAt)}
                      </td>

                      <td className="p-3">
                        <CalculationBreakdownModal
                          commissionId={hc.id}
                          orderId={hc.orderId}
                          amount={hc.amount.toString()}
                          currency={hc.currency}
                          calculationDetails={hc.calculationDetails}
                          referrerName={`${hc.referrerPartner.displayName} (${hc.referrerPartner.code})`}
                          referredName={`${hc.attribution.referredPartner.displayName} (${hc.attribution.referredPartner.code})`}
                          triggerSize="sm"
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
