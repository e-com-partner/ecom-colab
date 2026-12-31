"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Circle, Sparkles, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

type LocalChecklistState = {
  product: boolean;
  kit: boolean;
  hidden: boolean;
};

const DEFAULT_STATE: LocalChecklistState = {
  product: false,
  kit: false,
  hidden: false,
};

const DEFAULT_RAW = JSON.stringify(DEFAULT_STATE);
const CHECKLIST_EVENT = "ep-first-order-checklist-change";

function parseChecklistState(raw: string): LocalChecklistState {
  try {
    const parsed = JSON.parse(raw) as Partial<LocalChecklistState> | null;
    if (!parsed || typeof parsed !== "object") return DEFAULT_STATE;
    return {
      product: Boolean(parsed.product),
      kit: Boolean(parsed.kit),
      hidden: Boolean(parsed.hidden),
    };
  } catch {
    return DEFAULT_STATE;
  }
}

function subscribeChecklist(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const onChange = () => callback();
  window.addEventListener("storage", onChange);
  window.addEventListener(CHECKLIST_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHECKLIST_EVENT, onChange);
  };
}

function getStorageKey(userId: string): string {
  return `ep_first_order_checklist:${userId}`;
}

function writeChecklistState(userId: string, next: LocalChecklistState) {
  try {
    window.localStorage.setItem(getStorageKey(userId), JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(CHECKLIST_EVENT));
  } catch {
    // Ignore storage quota or private-browsing failures.
  }
}

export function PartnerFirstOrderChecklist({
  userId,
  hasNonCancelledOrder,
  hasDeliveredOrder,
  marketingKitHref,
}: {
  userId: string;
  hasNonCancelledOrder: boolean;
  hasDeliveredOrder: boolean;
  marketingKitHref: string;
}) {
  const { dict } = useI18n();
  const c = dict.partnerPortal.dashboard.firstOrderChecklist;
  const storageKey = getStorageKey(userId);

  const raw = useSyncExternalStore(
    subscribeChecklist,
    () => {
      try {
        return window.localStorage.getItem(storageKey) ?? DEFAULT_RAW;
      } catch {
        return DEFAULT_RAW;
      }
    },
    () => DEFAULT_RAW,
  );

  const localState = useMemo(() => parseChecklistState(raw), [raw]);

  const markLocalStep = useCallback(
    (key: "product" | "kit") => {
      const current = parseChecklistState(raw);
      if (current[key]) return;
      writeChecklistState(userId, { ...current, [key]: true });
    },
    [raw, userId],
  );

  const dismissChecklist = useCallback(() => {
    const current = parseChecklistState(raw);
    writeChecklistState(userId, { ...current, hidden: true });
  }, [raw, userId]);

  if (hasDeliveredOrder || localState.hidden) {
    return null;
  }

  const steps = [
    {
      key: "product" as const,
      title: c.stepProductTitle,
      desc: c.stepProductDesc,
      cta: c.stepProductCta,
      href: "/catalogue",
      done: localState.product,
      onAction: () => markLocalStep("product"),
    },
    {
      key: "kit" as const,
      title: c.stepKitTitle,
      desc: c.stepKitDesc,
      cta: c.stepKitCta,
      href: marketingKitHref,
      done: localState.kit,
      onAction: () => markLocalStep("kit"),
    },
    {
      key: "order" as const,
      title: c.stepOrderTitle,
      desc: c.stepOrderDesc,
      cta: c.stepOrderCta,
      href: "/nouvelle-commande",
      done: hasNonCancelledOrder,
      onAction: undefined,
    },
    {
      key: "delivered" as const,
      title: c.stepDeliveredTitle,
      desc: c.stepDeliveredDesc,
      cta: null,
      href: null,
      done: hasDeliveredOrder,
      onAction: undefined,
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;
  const progressText = c.progressLabel
    .replace("{done}", String(completedCount))
    .replace("{total}", String(steps.length));

  return (
    <Card
      className="border-primary/20 bg-gradient-to-br from-primary/5 via-card to-card"
      data-testid="first-order-checklist"
    >
      <CardHeader className="p-4 sm:p-6 pb-3 sm:pb-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <CardTitle className="text-base sm:text-lg leading-snug break-words">
                {c.title}
              </CardTitle>
              <Badge variant="secondary" className="text-[11px] font-medium whitespace-nowrap">
                {progressText}
              </Badge>
            </div>
            <CardDescription className="text-xs sm:text-sm leading-relaxed break-words">
              {c.subtitle}
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={dismissChecklist}
            className="h-8 shrink-0 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
            aria-label={c.dismiss}
          >
            <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{c.dismiss}</span>
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <div
              key={step.key}
              data-testid={`checklist-step-${step.key}`}
              data-done={step.done ? "true" : "false"}
              className={cn(
                "flex min-w-0 flex-col justify-between gap-3 rounded-lg border p-3 transition-colors",
                step.done
                  ? "border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/20"
                  : "border-border bg-background/80",
              )}
            >
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-start justify-between gap-1.5">
                  <div className="flex min-w-0 items-start gap-2">
                    {step.done ? (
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
                    <span className="min-w-0 text-sm font-semibold leading-snug break-words">
                      {index + 1}. {step.title}
                    </span>
                  </div>
                  {step.done ? (
                    <Badge
                      variant="success"
                      className="shrink-0 text-[10px] leading-tight"
                    >
                      {c.doneBadge}
                    </Badge>
                  ) : null}
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground break-words">
                  {step.desc}
                </p>
              </div>
              {step.href && step.cta ? (
                <Button
                  asChild
                  size="sm"
                  variant={step.done ? "outline" : "default"}
                  className="h-auto min-h-8 w-full justify-between gap-1.5 whitespace-normal px-3 py-1.5 text-start text-xs"
                >
                  <Link href={step.href} onClick={step.onAction}>
                    <span className="min-w-0 break-words">{step.cta}</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 shrink-0 rtl:rotate-180"
                      aria-hidden="true"
                    />
                  </Link>
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
