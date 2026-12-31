"use client";

import type { ProductPerfRow } from "@/modules/analytics/compute";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatPrice } from "@/lib/money";
import { useI18n } from "@/lib/i18n";

const LTR_STYLE = { direction: "ltr", unicodeBidi: "isolate" } as const;

export function PartnerProductPerfTable({ items }: { items: ProductPerfRow[] }) {
  const { dict } = useI18n();
  const t = dict.performances;
  const currencySymbol = dict.common.currency;

  return (
    <div className="space-y-3">
      {/* Mobile stacked cards (< md) */}
      <div className="space-y-2.5 md:hidden" data-testid="perf-product-cards-mobile">
        {items.map((item) => (
          <div key={item.productId} className="rounded-lg border p-3 space-y-2 bg-background">
            <div className="flex items-start justify-between gap-2">
              <span className="text-sm font-semibold min-w-0 break-words">{item.name}</span>
              <Badge
                variant={
                  item.deliveryRate >= 70
                    ? "success"
                    : item.deliveryRate >= 50
                      ? "warning"
                      : "destructive"
                }
                className="shrink-0"
              >
                <bdi dir="ltr" style={LTR_STYLE}>
                  {item.deliveryRate}%
                </bdi>
              </Badge>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
              <div className="flex justify-between gap-1 text-muted-foreground">
                <span>{t.colOrders}:</span>
                <bdi dir="ltr" style={LTR_STYLE} className="font-medium text-foreground">
                  {item.totalOrders}
                </bdi>
              </div>
              <div className="flex justify-between gap-1 text-muted-foreground">
                <span>{t.colUnits}:</span>
                <bdi dir="ltr" style={LTR_STYLE} className="font-medium text-foreground">
                  {item.unitsSold}
                </bdi>
              </div>
              <div className="flex justify-between gap-1 text-muted-foreground">
                <span>{t.colDelivered}:</span>
                <bdi dir="ltr" style={LTR_STYLE} className="font-medium text-emerald-600">
                  {item.deliveredUnits}
                </bdi>
              </div>
              <div className="flex justify-between gap-1 text-muted-foreground">
                <span>{t.colReturnedRefused}:</span>
                <bdi dir="ltr" style={LTR_STYLE} className="font-medium text-rose-600">
                  {item.returnedUnits}
                </bdi>
              </div>
              <div className="flex justify-between gap-1 text-muted-foreground">
                <span>{t.colDeliveredTurnover}:</span>
                <bdi dir="ltr" style={LTR_STYLE} className="font-semibold text-foreground">
                  {formatPrice(item.turnover)} {currencySymbol}
                </bdi>
              </div>
              <div className="flex justify-between gap-1 text-muted-foreground">
                <span>{t.colDeliveredEarning}:</span>
                <bdi dir="ltr" style={LTR_STYLE} className="font-bold text-emerald-600">
                  {formatPrice(item.earnings)} {currencySymbol}
                </bdi>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop table (>= md) */}
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t.colProduct}</TableHead>
              <TableHead className="text-center">{t.colOrders}</TableHead>
              <TableHead className="text-center">{t.colUnits}</TableHead>
              <TableHead className="text-center">{t.colDelivered}</TableHead>
              <TableHead className="text-center">{t.colReturnedRefused}</TableHead>
              <TableHead className="text-center">{t.colDeliveryRate}</TableHead>
              <TableHead className="text-end">{t.colDeliveredTurnover}</TableHead>
              <TableHead className="text-end">{t.colDeliveredEarning}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.productId}>
                <TableCell className="text-xs font-medium">{item.name}</TableCell>
                <TableCell className="text-center text-xs">
                  <bdi dir="ltr" style={LTR_STYLE}>
                    {item.totalOrders}
                  </bdi>
                </TableCell>
                <TableCell className="text-center text-xs">
                  <bdi dir="ltr" style={LTR_STYLE}>
                    {item.unitsSold}
                  </bdi>
                </TableCell>
                <TableCell className="text-center text-xs font-medium text-emerald-600">
                  <bdi dir="ltr" style={LTR_STYLE}>
                    {item.deliveredUnits}
                  </bdi>
                </TableCell>
                <TableCell className="text-center text-xs font-medium text-rose-600">
                  <bdi dir="ltr" style={LTR_STYLE}>
                    {item.returnedUnits}
                  </bdi>
                </TableCell>
                <TableCell className="text-center">
                  <Badge
                    variant={
                      item.deliveryRate >= 70
                        ? "success"
                        : item.deliveryRate >= 50
                          ? "warning"
                          : "destructive"
                    }
                  >
                    <bdi dir="ltr" style={LTR_STYLE}>
                      {item.deliveryRate}%
                    </bdi>
                  </Badge>
                </TableCell>
                <TableCell className="text-end text-xs font-semibold">
                  <bdi dir="ltr" style={LTR_STYLE}>
                    {formatPrice(item.turnover)} {currencySymbol}
                  </bdi>
                </TableCell>
                <TableCell className="text-end text-xs font-bold text-emerald-600">
                  <bdi dir="ltr" style={LTR_STYLE}>
                    {formatPrice(item.earnings)} {currencySymbol}
                  </bdi>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground pt-1" data-testid="perf-table-footnote">
        {t.tablePeriodFootnote}
      </p>
    </div>
  );
}
