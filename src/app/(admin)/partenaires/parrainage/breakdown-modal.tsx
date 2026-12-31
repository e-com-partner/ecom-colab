"use client";

import type { Prisma } from "@prisma/client";
import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Calculator, X, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/money";
import { useI18n } from "@/lib/i18n";

export interface CalculationBreakdownProps {
  commissionId: string;
  orderId?: string | null;
  amount: string | number;
  currency?: string;
  calculationDetails?: Prisma.JsonValue | null;
  referrerName?: string;
  referredName?: string;
  triggerLabel?: string;
  triggerVariant?: "outline" | "ghost" | "default" | "secondary";
  triggerSize?: "sm" | "default" | "icon";
}

export function CalculationBreakdownModal({
  commissionId,
  orderId,
  amount,
  currency = "TND",
  calculationDetails,
  referrerName,
  referredName,
  triggerLabel,
  triggerVariant = "outline",
  triggerSize = "sm",
}: CalculationBreakdownProps) {
  const { dict, locale } = useI18n();
  const [open, setOpen] = useState(false);

  const details =
    typeof calculationDetails === "string"
      ? (() => {
          try {
            return JSON.parse(calculationDetails);
          } catch {
            return null;
          }
        })()
      : calculationDetails;

  const revenue = details?.revenue ?? details?.R ?? null;
  const expenses = details?.expenses ?? details?.E ?? null;
  const profit = details?.profit ?? details?.P ?? null;
  const adminShare = details?.adminShare ?? details?.A ?? null;
  const remainingPool = details?.remainingPool ?? details?.B ?? null;
  const commissionRate = details?.commissionRate ?? details?.r ?? null;
  const referralCommission =
    details?.referralCommission ?? details?.C ?? amount;
  const balanceAfterCommission = details?.balanceAfterCommission ?? null;
  const referrerLevel = details?.referrerLevel ?? (details?.level || null);
  const isProfitable = details?.isProfitable ?? (profit ? Number(profit) > 0 : true);
  const requiresCostReview =
    details?.requiresCostReview === true || details?.missingCostData === true;

  const ratePercent = commissionRate
    ? `${(Number(commissionRate) * 100).toFixed(0)}%`
    : referrerLevel === 5
      ? "30%"
      : referrerLevel === 4
        ? "20%"
        : referrerLevel === 3
          ? "15%"
          : referrerLevel === 2
            ? "7%"
            : "3%";

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button variant={triggerVariant} size={triggerSize} className="gap-1.5 text-xs">
          <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
          {triggerLabel ?? (locale === "ar" ? "تفاصيل الحساب" : locale === "en" ? "Calculation Breakdown" : "Détail du calcul")}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs transition-opacity animate-in fade-in" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-card p-6 shadow-xl animate-in fade-in zoom-in-95 duration-150"
          aria-describedby="calculation-modal-description"
        >
          <div className="flex items-start justify-between border-b pb-4">
            <div>
              <Dialog.Title className="text-lg font-bold tracking-tight text-foreground flex items-center gap-2">
                <Calculator className="h-5 w-5 text-primary" aria-hidden="true" />
                {locale === "ar" ? "التفكيك المالي للعمولة" : locale === "en" ? "Financial Breakdown" : "Décomposition financière"}
              </Dialog.Title>
              <Dialog.Description
                id="calculation-modal-description"
                className="mt-1 text-xs text-muted-foreground"
              >
                {locale === "ar" ? "شفافية احتساب تقاسم الأرباح وعمولة الإحالة." : locale === "en" ? "Full transparency on profit sharing and referral commission formula." : "Transparence du calcul de profit sharing et commission de parrainage."}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label={dict.common.close}
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <div className="mt-4 space-y-4 text-sm">
            {/* Context meta */}
            <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/50 p-3 text-xs">
              <div>
                <span className="text-muted-foreground">ID:</span>
                <p className="font-mono font-medium truncate">{commissionId}</p>
              </div>
              {orderId && (
                <div>
                  <span className="text-muted-foreground">{dict.orders.title}:</span>
                  <p className="font-mono font-medium truncate">{orderId}</p>
                </div>
              )}
              {referrerName && (
                <div>
                  <span className="text-muted-foreground">{dict.nav.referrals}:</span>
                  <p className="font-medium truncate">{referrerName}</p>
                </div>
              )}
              {referredName && (
                <div>
                  <span className="text-muted-foreground">{dict.partnerPortal.referrals.activeReferrals}:</span>
                  <p className="font-medium truncate">{referredName}</p>
                </div>
              )}
            </div>

            {/* Formula Explanation Banner */}
            <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs text-foreground space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-primary">
                <Info className="h-3.5 w-3.5" />
                <span>
                  {locale === "ar"
                    ? "صافي الربح = الإيرادات − المصاريف · حصة المنصة = 70% · وعاء العمولة = 30% · العمولة = الوعاء × النسبة"
                    : locale === "en"
                      ? "Net Profit = Revenue − Expenses · Platform Share = 70% · Referral Pool = 30% · Commission = Pool × Rate"
                      : "Bénéfice net = Revenus − Dépenses · Part Admin = 70 % · Pool restant = 30 % · Commission = Pool × taux"}
                </span>
              </div>
            </div>

            {requiresCostReview && (
              <div className="rounded-lg border border-warning-300 bg-warning-50 p-3 text-xs text-warning-800">
                {locale === "ar"
                  ? "معلّقة للمراجعة: بيانات التكلفة أو اللقطة المالية المطلوبة مفقودة."
                  : locale === "en"
                    ? "Held for review: required order snapshot or direct cost data is missing."
                    : "Retenue pour vérification : données de coût ou snapshot financier manquantes."}
              </div>
            )}

            {/* Variables breakdown Table */}
            <div className="divide-y rounded-lg border bg-card text-xs">
              <div className="flex items-center justify-between p-2.5">
                <div>
                  <span className="font-semibold text-foreground">{locale === "ar" ? "الإيرادات المحصلة" : locale === "en" ? "Collected Revenue" : "Revenu encaissé"}</span>
                  <p className="text-muted-foreground">{locale === "ar" ? "رقم المعاملات المحصل" : locale === "en" ? "Collected revenue" : "Chiffre d'affaires collecté / réglé"}</p>
                </div>
                <span className="font-mono font-semibold text-foreground">
                  {revenue !== null ? formatMoney(revenue, { currency }) : "N/A"}
                </span>
              </div>

              <div className="flex items-center justify-between p-2.5">
                <div>
                  <span className="font-semibold text-foreground">{locale === "ar" ? "المصاريف المباشرة" : locale === "en" ? "Attributable Expenses" : "Dépenses imputables"}</span>
                  <p className="text-muted-foreground">{locale === "ar" ? "تكاليف التشغيل المباشرة" : locale === "en" ? "Direct operational costs" : "Coûts et dépenses d'exploitation"}</p>
                </div>
                <span className="font-mono font-semibold text-danger-600">
                  {expenses !== null ? `-${formatMoney(expenses, { currency })}` : "N/A"}
                </span>
              </div>

              <div className="flex items-center justify-between bg-muted/30 p-2.5">
                <div>
                  <span className="font-bold text-foreground">{locale === "ar" ? "صافي الربح (الإيرادات − المصاريف)" : locale === "en" ? "Net Profit (Revenue − Expenses)" : "Bénéfice net (Revenus − Dépenses)"}</span>
                  <p className="text-muted-foreground">{locale === "ar" ? "الربح قبل التوزيع" : locale === "en" ? "Profit before allocation" : "Bénéfice avant répartition"}</p>
                </div>
                <div className="text-right">
                  <span className="font-mono font-bold text-foreground">
                    {profit !== null ? formatMoney(profit, { currency }) : "N/A"}
                  </span>
                  {!isProfitable && (
                    <Badge variant="destructive" className="ml-2 text-[10px]">
                      {locale === "ar" ? "عجز (P ≤ 0)" : locale === "en" ? "Deficit (P ≤ 0)" : "Déficit (P ≤ 0)"}
                    </Badge>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between p-2.5">
                <div>
                  <span className="font-semibold text-foreground">{locale === "ar" ? "حصة المنصة (70% من صافي الربح)" : locale === "en" ? "Platform Share (70% of Profit)" : "Part Admin (70 % du bénéfice)"}</span>
                  <p className="text-muted-foreground">{locale === "ar" ? "حصة تسيير المنصة (70%)" : locale === "en" ? "Platform share (70%)" : "Part revenant à la plateforme (70%)"}</p>
                </div>
                <span className="font-mono font-semibold text-foreground">
                  {adminShare !== null ? formatMoney(adminShare, { currency }) : "N/A"}
                </span>
              </div>

              <div className="flex items-center justify-between bg-primary/5 p-2.5">
                <div>
                  <span className="font-semibold text-primary">{locale === "ar" ? "وعاء العمولة (30% من صافي الربح)" : locale === "en" ? "Remaining Pool (30% of Profit)" : "Pool restant (30 % du bénéfice)"}</span>
                  <p className="text-muted-foreground">{locale === "ar" ? "وعاء حساب العمولة (30%)" : locale === "en" ? "Commission pool (30%)" : "Assiette de calcul de commission (30%)"}</p>
                </div>
                <span className="font-mono font-bold text-primary">
                  {remainingPool !== null ? formatMoney(remainingPool, { currency }) : "N/A"}
                </span>
              </div>

              <div className="flex items-center justify-between p-2.5">
                <div>
                  <span className="font-semibold text-foreground">{locale === "ar" ? "نسبة الإحالة المطبقة" : locale === "en" ? "Applied Referral Rate" : "Taux de parrainage appliqué"}</span>
                  <p className="text-muted-foreground">
                    {referrerLevel
                      ? `${dict.announcements.levelNumber.replace("{level}", String(referrerLevel))}`
                      : locale === "ar"
                        ? "نسبة المستوى"
                        : locale === "en"
                          ? "Tier Rate"
                          : "Taux du palier"}
                  </p>
                </div>
                <Badge variant="secondary" className="font-mono font-bold">
                  {ratePercent}
                </Badge>
              </div>

              <div className="flex items-center justify-between bg-success-50/60 p-3">
                <div>
                  <span className="font-bold text-success-800">
                    {locale === "ar" ? "العمولة المحسوبة (الوعاء × النسبة)" : locale === "en" ? "Calculated Commission (Pool × Rate)" : "Commission calculée (Pool × taux)"}
                  </span>
                  <p className="text-success-700">{locale === "ar" ? "المبلغ الصافي للراعي" : locale === "en" ? "Net amount credited to referrer" : "Montant net attribué au parrain"}</p>
                </div>
                <span className="font-mono text-base font-extrabold text-success-700">
                  {formatMoney(referralCommission, { currency })}
                </span>
              </div>

              {balanceAfterCommission !== null && (
                <div className="flex items-center justify-between p-2.5 text-muted-foreground">
                  <div>
                    <span>{locale === "ar" ? "رصيد الوعاء بعد العمولة (الوعاء − العمولة)" : locale === "en" ? "Remaining Pool Balance (Pool − Commission)" : "Solde du pool après commission"}</span>
                  </div>
                  <span className="font-mono">
                    {formatMoney(balanceAfterCommission, { currency })}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <Dialog.Close asChild>
              <Button type="button" variant="outline" size="sm">
                {dict.common.close}
              </Button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
