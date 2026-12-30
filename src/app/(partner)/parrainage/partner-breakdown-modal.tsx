"use client";

import type { Prisma } from "@prisma/client";
import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Calculator, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/money";
import { useI18n } from "@/lib/i18n";

export interface PartnerBreakdownProps {
  commissionId: string;
  orderId?: string | null;
  amount: string | number;
  currency?: string;
  calculationDetails?: Prisma.JsonValue | null;
  referredName?: string;
}

export function PartnerBreakdownModal({
  orderId,
  amount,
  currency = "TND",
  calculationDetails,
  referredName,
}: PartnerBreakdownProps) {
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
  const referralCommission = details?.referralCommission ?? details?.C ?? amount;
  const referrerLevel = details?.referrerLevel ?? (details?.level || null);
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
        <Button variant="ghost" size="sm" className="gap-1 text-xs text-primary hover:text-primary hover:bg-primary/10">
          <Calculator className="h-3.5 w-3.5" />
          {locale === "ar" ? "تفاصيل احتساب العمولة" : locale === "en" ? "Calculation Details" : "Détails du calcul"}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs transition-opacity animate-in fade-in" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-card p-6 shadow-xl animate-in fade-in zoom-in-95 duration-150"
          aria-describedby="partner-calc-description"
        >
          <div className="flex items-start justify-between border-b pb-4">
            <div>
              <Dialog.Title className="text-lg font-bold tracking-tight text-foreground flex items-center gap-2">
                <Calculator className="h-5 w-5 text-primary" />
                {locale === "ar" ? "شفافية احتساب الأرباح" : locale === "en" ? "Earnings Calculation Transparency" : "Transparence du calcul de vos gains"}
              </Dialog.Title>
              <Dialog.Description
                id="partner-calc-description"
                className="mt-1 text-xs text-muted-foreground"
              >
                {locale === "ar" ? "تفصيل الإيرادات، المصاريف واحتساب العمولة المستحقة." : locale === "en" ? "Detailed breakdown of revenue, expenses, and your commission formula." : "Décomposition détaillée des recettes, dépenses et calcul de votre commission."}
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

          <div className="mt-4 space-y-4 text-xs">
            {/* Meta info */}
            <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/40 p-3">
              {referredName && (
                <div>
                  <span className="text-muted-foreground">{locale === "ar" ? "الشريك المُحال :" : locale === "en" ? "Referred Partner:" : "Filleul associé :"}</span>
                  <p className="font-semibold text-foreground truncate">{referredName}</p>
                </div>
              )}
              {orderId && (
                <div>
                  <span className="text-muted-foreground">{locale === "ar" ? "الطلب المصدر :" : locale === "en" ? "Source Order:" : "Commande source :"}</span>
                  <p className="font-mono font-medium text-foreground truncate">{orderId}</p>
                </div>
              )}
            </div>

            {requiresCostReview && (
              <div className="rounded-lg border border-warning-300 bg-warning-50 p-3 text-xs text-warning-800">
                {locale === "ar"
                  ? "معلّقة للمراجعة: بيانات تكلفة الطلب غير مكتملة حالياً."
                  : locale === "en"
                    ? "Under review: required order cost details are currently incomplete."
                    : "En vérification : les données de coût requises pour cette commande sont incomplètes."}
              </div>
            )}

            {/* R, E, P, A, B, C breakdown */}
            <div className="divide-y rounded-lg border bg-card">
              <div className="flex items-center justify-between p-2.5">
                <div>
                  <span className="font-medium text-foreground">1. {locale === "ar" ? "الإيرادات المحصلة" : locale === "en" ? "Collected Revenue" : "Chiffre d'affaires encaissé"}</span>
                  <p className="text-muted-foreground">{locale === "ar" ? "صافي قيمة الطلب" : locale === "en" ? "Net order value" : "Revenu net réglé de la commande"}</p>
                </div>
                <span className="font-mono font-semibold text-foreground">
                  {revenue !== null ? formatMoney(revenue, { currency }) : "N/A"}
                </span>
              </div>

              <div className="flex items-center justify-between p-2.5">
                <div>
                  <span className="font-medium text-foreground">2. {locale === "ar" ? "المصاريف المباشرة" : locale === "en" ? "Direct Expenses" : "Dépenses d'exploitation"}</span>
                  <p className="text-muted-foreground">{locale === "ar" ? "تكاليف الشحن والمصاريف المباشرة" : locale === "en" ? "Shipping and direct fees" : "Coûts d'expédition et frais directs"}</p>
                </div>
                <span className="font-mono font-semibold text-danger-600">
                  {expenses !== null ? `-${formatMoney(expenses, { currency })}` : "N/A"}
                </span>
              </div>

              <div className="flex items-center justify-between bg-muted/20 p-2.5">
                <div>
                  <span className="font-semibold text-foreground">3. {locale === "ar" ? "صافي الربح (الإيرادات ناقص المصاريف)" : locale === "en" ? "Net Profit (Revenue minus Expenses)" : "Marge bénéficiaire (Revenus moins dépenses)"}</span>
                  <p className="text-muted-foreground">{locale === "ar" ? "صافي ربح العملية" : locale === "en" ? "Net operating profit" : "Bénéfice net d'opération"}</p>
                </div>
                <span className="font-mono font-bold text-foreground">
                  {profit !== null ? formatMoney(profit, { currency }) : "N/A"}
                </span>
              </div>

              <div className="flex items-center justify-between p-2.5">
                <div>
                  <span className="font-medium text-foreground">4. {locale === "ar" ? "حصة المنصة (70% من صافي الربح)" : locale === "en" ? "Platform Share (70% of Net Profit)" : "Part plateforme (70 % du bénéfice net)"}</span>
                  <p className="text-muted-foreground">{locale === "ar" ? "إدارة وتسيير المنصة" : locale === "en" ? "Platform management share" : "Part de gestion de la plateforme"}</p>
                </div>
                <span className="font-mono text-muted-foreground">
                  {adminShare !== null ? formatMoney(adminShare, { currency }) : "N/A"}
                </span>
              </div>

              <div className="flex items-center justify-between bg-primary/5 p-2.5">
                <div>
                  <span className="font-semibold text-primary">5. {locale === "ar" ? "الوعاء المخصص للعمولات (30% من صافي الربح)" : locale === "en" ? "Referral Pool (30% of Net Profit)" : "Part réservée au parrainage (30 % du bénéfice net)"}</span>
                  <p className="text-muted-foreground">{locale === "ar" ? "وعاء احتساب العمولة (30%)" : locale === "en" ? "Commission calculation base (30%)" : "Assiette de votre commission (30%)"}</p>
                </div>
                <span className="font-mono font-bold text-primary">
                  {remainingPool !== null ? formatMoney(remainingPool, { currency }) : "N/A"}
                </span>
              </div>

              <div className="flex items-center justify-between p-2.5">
                <div>
                  <span className="font-medium text-foreground">6. {locale === "ar" ? "نسبة العمولة الخاصة بمستواك" : locale === "en" ? "Your Applied Rate" : "Votre taux de parrainage"}</span>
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

              <div className="flex items-center justify-between bg-success-50/70 p-3">
                <div>
                  <span className="font-bold text-success-800">
                    7. {locale === "ar" ? "عمولة الإحالة المستحقة (الوعاء × نسبتك)" : locale === "en" ? "Your Referral Commission (Pool × Rate)" : "Votre commission de parrainage (Part parrainage × taux)"}
                  </span>
                  <p className="text-success-700">{locale === "ar" ? "المبلغ المضاف إلى رصيدك" : locale === "en" ? "Amount credited to your wallet" : "Montant crédité à votre compte"}</p>
                </div>
                <span className="font-mono text-base font-extrabold text-success-700">
                  {formatMoney(referralCommission, { currency })}
                </span>
              </div>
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
