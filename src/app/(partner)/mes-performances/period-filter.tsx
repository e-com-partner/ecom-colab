"use client";

import Link from "next/link";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import type { PerformancePeriodPreset } from "@/lib/tunis-date";

export function PartnerPeriodFilter({
  preset,
  from,
  to,
}: {
  preset: PerformancePeriodPreset;
  from: string;
  to: string;
}) {
  const { dict } = useI18n();
  const t = dict.performances;

  const shortcuts: Array<{ id: Exclude<PerformancePeriodPreset, "custom">; label: string }> = [
    { id: "7d", label: t.preset7Days },
    { id: "30d", label: t.preset30Days },
    { id: "month", label: t.presetThisMonth },
    { id: "all", label: t.presetAll },
  ];

  const isFiltered = preset !== "all";

  return (
    <div className="space-y-3 rounded-xl border bg-card p-3 sm:p-4" data-testid="perf-period-filter">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground me-1">
          {t.periodFilterLabel}:
        </span>
        {shortcuts.map((s) => (
          <Button
            key={s.id}
            asChild
            size="sm"
            variant={preset === s.id ? "default" : "outline"}
            className="h-8 text-xs"
          >
            <Link href={s.id === "all" ? "/mes-performances" : `/mes-performances?preset=${s.id}`}>
              {s.label}
            </Link>
          </Button>
        ))}
      </div>

      <form
        method="GET"
        action="/mes-performances"
        className="flex flex-wrap items-end gap-2.5"
      >
        <div className="flex min-w-[130px] flex-1 flex-col gap-1 sm:flex-initial sm:w-40">
          <label htmlFor="perf-from" className="text-xs font-medium text-muted-foreground">
            {t.fromDate}
          </label>
          <Input
            id="perf-from"
            name="from"
            type="date"
            defaultValue={from}
            dir="ltr"
            className="h-9"
          />
        </div>

        <div className="flex min-w-[130px] flex-1 flex-col gap-1 sm:flex-initial sm:w-40">
          <label htmlFor="perf-to" className="text-xs font-medium text-muted-foreground">
            {t.toDate}
          </label>
          <Input
            id="perf-to"
            name="to"
            type="date"
            defaultValue={to}
            dir="ltr"
            className="h-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" size="sm" variant="outline" className="h-9">
            {t.applyPeriod}
          </Button>
          {isFiltered && (
            <Button asChild size="sm" variant="ghost" className="h-9">
              <Link href="/mes-performances">
                <X className="h-4 w-4 me-1" aria-hidden="true" />
                {t.resetPeriod}
              </Link>
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
