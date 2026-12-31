"use client";

import type { ReactNode } from "react";
import { Award, CheckCircle2, Circle, Clock, Info, Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useI18n } from "@/lib/i18n/context";
import { formatPrice } from "@/lib/money";
import { getLocalizedLevelName } from "@/modules/finance/performance-levels";
import type { PartnerLevelCardData } from "@/modules/finance/performance-service";
import { cn } from "@/lib/utils";

type CriterionRow = {
  key: string;
  label: string;
  met: boolean;
  valueNode: ReactNode;
};

function renderRatioLtr(
  current: ReactNode,
  required: ReactNode,
  requiredDir: "ltr" | "rtl" | "auto" = "ltr",
): ReactNode {
  return (
    <span
      dir="ltr"
      style={{ direction: "ltr", unicodeBidi: "isolate" }}
      className="inline-flex flex-wrap items-center gap-1 tabular-nums"
    >
      <bdi dir="ltr" style={{ direction: "ltr", unicodeBidi: "isolate" }}>
        {current}
      </bdi>
      <span>/</span>
      <bdi
        dir={requiredDir}
        style={
          requiredDir === "auto"
            ? { unicodeBidi: "isolate" }
            : { direction: requiredDir, unicodeBidi: "isolate" }
        }
      >
        {required}
      </bdi>
    </span>
  );
}

export function PartnerMyLevelCard({ data }: { data: PartnerLevelCardData | null }) {
  const { dict, locale } = useI18n();

  if (!data || !data.hasActiveLevels) {
    return null;
  }

  const ml = dict.partnerPortal.dashboard.myLevel;
  const currencySymbol = dict.common.currency;
  const { overview, effectiveRate, hasProductOverrides, isMaxLevel, pendingValidation } =
    data;

  const currentLevelName = overview.currentLevel
    ? getLocalizedLevelName(overview.currentLevel, locale)
    : ml.noLevel;

  const shareDisplay =
    effectiveRate.type === "PERCENTAGE"
      ? `${effectiveRate.rate} %`
      : `${formatPrice(effectiveRate.rate)} ${currencySymbol}`;

  const shareSourceLabel =
    effectiveRate.source === "PARTNER"
      ? ml.shareSourcePartnerOverride
      : effectiveRate.source === "PERFORMANCE_LEVEL"
        ? ml.shareSourceLevel
        : ml.shareSourceGlobal;

  const nextLevel = overview.nextLevel;
  const nextProgress = overview.nextLevelProgress;

  const visibleCriteria: CriterionRow[] = [];
  if (nextLevel && nextProgress) {
    const { checks } = nextProgress;
    if (checks.deliveredOrders.required > 0) {
      visibleCriteria.push({
        key: "deliveredOrders",
        label: ml.criterionDeliveredOrders,
        met: checks.deliveredOrders.met,
        valueNode: renderRatioLtr(
          checks.deliveredOrders.current,
          checks.deliveredOrders.required,
        ),
      });
    }
    if (checks.deliveryRate.required > 0) {
      visibleCriteria.push({
        key: "deliveryRate",
        label: ml.criterionDeliveryRate,
        met: checks.deliveryRate.met,
        valueNode: renderRatioLtr(
          `${checks.deliveryRate.current} %`,
          `${checks.deliveryRate.required} %`,
        ),
      });
    }
    if (checks.confirmationRate.required > 0) {
      visibleCriteria.push({
        key: "confirmationRate",
        label: ml.criterionConfirmationRate,
        met: checks.confirmationRate.met,
        valueNode: renderRatioLtr(
          `${checks.confirmationRate.current} %`,
          `${checks.confirmationRate.required} %`,
        ),
      });
    }
    if (checks.returnRate.required < 100) {
      const [maxPrefix, maxSuffix] = ml.maxReturnSuffix.split("{req}");
      visibleCriteria.push({
        key: "returnRate",
        label: ml.criterionMaxReturnRate,
        met: checks.returnRate.met,
        valueNode: renderRatioLtr(
          `${checks.returnRate.current} %`,
          <span
            dir={locale === "ar" ? "rtl" : "ltr"}
            style={{
              direction: locale === "ar" ? "rtl" : "ltr",
              unicodeBidi: "isolate",
            }}
            className="inline-flex items-center gap-1"
          >
            <span>{maxPrefix.trim()}</span>
            <bdi
              dir="ltr"
              style={{ direction: "ltr", unicodeBidi: "isolate" }}
            >{`${checks.returnRate.required}${locale === "fr" ? " " : ""}${maxSuffix?.trim() ?? ""}`}</bdi>
          </span>,
          locale === "ar" ? "rtl" : "ltr",
        ),
      });
    }
    if (checks.turnover.required > 0) {
      visibleCriteria.push({
        key: "turnover",
        label: ml.criterionTurnover,
        met: checks.turnover.met,
        valueNode: renderRatioLtr(
          `${formatPrice(checks.turnover.current)} ${currencySymbol}`,
          `${formatPrice(checks.turnover.required)} ${currencySymbol}`,
        ),
      });
    }
    if (checks.activeReferrals.required > 0) {
      visibleCriteria.push({
        key: "activeReferrals",
        label: ml.criterionActiveReferrals,
        met: checks.activeReferrals.met,
        valueNode: renderRatioLtr(
          checks.activeReferrals.current,
          checks.activeReferrals.required,
        ),
      });
    }
  }

  const visibleMetCount = visibleCriteria.filter((c) => c.met).length;
  const [progBefore, progAfter] = ml.criteriaProgress.split("{met} / {total}");
  const nextShareParts = ml.nextLevelShare.split("{rate}");

  return (
    <Card
      data-testid="partner-my-level-card"
      className="border-border/80 bg-card"
    >
      <CardHeader className="p-4 sm:p-6 pb-3 sm:pb-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Award className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <CardTitle className="text-base sm:text-lg leading-snug break-words">
                {ml.title}
              </CardTitle>
              <Badge
                variant={overview.currentLevel ? "default" : "secondary"}
                className="text-xs font-semibold break-words"
                data-testid="current-level-badge"
              >
                {currentLevelName}
              </Badge>
              {isMaxLevel ? (
                <Badge
                  variant="success"
                  className="text-[11px] font-medium"
                  data-testid="max-level-badge"
                >
                  {ml.maxLevelTitle}
                </Badge>
              ) : null}
            </div>
            <CardDescription className="text-xs sm:text-sm leading-relaxed break-words">
              {ml.subtitle}
            </CardDescription>
          </div>

          <div className="flex min-w-0 flex-col items-start gap-1 rounded-lg border bg-muted/40 px-3 py-2 sm:items-end">
            <span className="text-[11px] text-muted-foreground break-words">
              {ml.appliedShareLabel}
            </span>
            <div className="flex flex-wrap items-baseline gap-2">
              <bdi
                dir="ltr"
                style={{ direction: "ltr", unicodeBidi: "isolate" }}
                className="text-lg font-bold tabular-nums text-foreground"
                data-testid="applied-share-value"
              >
                {shareDisplay}
              </bdi>
              <span className="text-[11px] text-muted-foreground break-words">
                ({shareSourceLabel})
              </span>
            </div>
            {hasProductOverrides ? (
              <p className="flex items-center gap-1 text-[11px] text-muted-foreground break-words">
                <Info className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{ml.productOverridesNote}</span>
              </p>
            ) : null}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0 space-y-3">
        {isMaxLevel ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
            <Trophy className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="min-w-0 space-y-0.5">
              <p className="font-semibold break-words">{ml.maxLevelTitle}</p>
              <p className="leading-relaxed break-words">{ml.maxLevelDesc}</p>
            </div>
          </div>
        ) : nextLevel ? (
          <div className="space-y-3 rounded-lg border bg-background/60 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {ml.nextLevelLabel} :
                </span>
                <span
                  className="text-sm font-semibold text-foreground break-words"
                  data-testid="next-level-name"
                >
                  {getLocalizedLevelName(nextLevel, locale)}
                </span>
                <Badge variant="outline" className="gap-1 text-[11px]">
                  <span>{nextShareParts[0].trim()}</span>
                  <bdi
                    dir="ltr"
                    style={{ direction: "ltr", unicodeBidi: "isolate" }}
                  >
                    {`${nextLevel.sharePercentage}${locale === "fr" ? " " : ""}${nextShareParts[1]?.trim() ?? ""}`}
                  </bdi>
                </Badge>
              </div>
              {visibleCriteria.length > 0 ? (
                <Badge
                  variant="secondary"
                  className="gap-1 text-[11px] whitespace-nowrap"
                  data-testid="criteria-progress-badge"
                >
                  {progBefore.trim() ? <span>{progBefore.trim()}</span> : null}
                  <bdi
                    dir="ltr"
                    style={{ direction: "ltr", unicodeBidi: "isolate" }}
                  >
                    {`${visibleMetCount} / ${visibleCriteria.length}`}
                  </bdi>
                  {progAfter?.trim() ? <span>{progAfter.trim()}</span> : null}
                </Badge>
              ) : null}
            </div>

            {pendingValidation ? (
              <div
                data-testid="level-pending-validation"
                className="flex items-start gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300"
              >
                <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0 font-medium leading-relaxed break-words">
                  {ml.pendingValidation}
                </span>
              </div>
            ) : null}

            {visibleCriteria.length > 0 ? (
              <div
                className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3"
                data-testid="next-level-criteria-grid"
              >
                {visibleCriteria.map((criterion) => (
                  <div
                    key={criterion.key}
                    data-testid={`criterion-${criterion.key}`}
                    data-met={criterion.met ? "true" : "false"}
                    className={cn(
                      "flex min-w-0 items-start gap-2 rounded-md border p-2.5",
                      criterion.met
                        ? "border-emerald-200 bg-emerald-50/40 dark:border-emerald-900/50 dark:bg-emerald-950/20"
                        : "border-border bg-card/70",
                    )}
                  >
                    {criterion.met ? (
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/70"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-xs font-medium text-muted-foreground break-words">
                        {criterion.label}
                      </p>
                      <div className="text-sm font-semibold tabular-nums text-foreground break-words">
                        {criterion.valueNode}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
