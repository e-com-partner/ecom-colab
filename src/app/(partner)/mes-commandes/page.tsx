import Link from "next/link";
import type { Metadata } from "next";
import { ChevronRight, Download, PlusCircle, Upload, X } from "lucide-react";
import { requireSession } from "@/lib/rbac";
import { listPartnerOrders } from "@/modules/orders/queries";
import { formatPrice } from "@/lib/money";
import { formatTunisShortDate, parseCalendarDate } from "@/lib/tunis-date";
import {
  ORDER_FILTER_STATUSES,
  ORDER_STATUS_LABELS,
} from "@/modules/orders/labels";
import type { OrderStatus } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { NativeSelect } from "@/components/ui/native-select";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getServerLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionaries";

export const metadata: Metadata = { title: "Mes commandes" };

const LTR_STYLE = { direction: "ltr", unicodeBidi: "isolate" } as const;

export default async function MyOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const user = await requireSession(["PARTNER"]);
  const status =
    typeof sp.status === "string" &&
    (ORDER_FILTER_STATUSES as string[]).includes(sp.status)
      ? (sp.status as OrderStatus)
      : undefined;
  const from =
    typeof sp.from === "string" && parseCalendarDate(sp.from)
      ? sp.from.trim()
      : undefined;
  const to =
    typeof sp.to === "string" && parseCalendarDate(sp.to)
      ? sp.to.trim()
      : undefined;
  const page = Math.max(1, Number(sp.page) || 1);

  const locale = await getServerLocale();
  const dict = getDictionary(locale);
  const t = dict.orders;
  const c = dict.common;
  const currencySymbol = dict.common.currency;

  const { items, total, totalPages } = await listPartnerOrders(
    user.partnerId!,
    { status, from, to, page },
  );

  const exportParams = new URLSearchParams();
  if (status) exportParams.set("status", status);
  if (from) exportParams.set("from", from);
  if (to) exportParams.set("to", to);
  const exportQuery = exportParams.toString();
  const exportHref = `/api/partner/orders/export${exportQuery ? `?${exportQuery}` : ""}`;

  const paginationSearchParams: Record<string, string> = {};
  if (status) paginationSearchParams.status = status;
  if (from) paginationSearchParams.from = from;
  if (to) paginationSearchParams.to = to;

  const hasFilters = Boolean(status || from || to);
  const countSuffix = locale === "ar" ? "طلب" : locale === "en" ? "order(s)" : "commande(s)";
  const trackLabel = locale === "ar" ? "متابعة" : locale === "en" ? "Track" : "Suivre";
  const viewAllOrdersLabel =
    locale === "ar"
      ? "عرض جميع طلباتي"
      : locale === "en"
        ? "View all my orders"
        : "Voir toutes mes commandes";

  return (
    <div className="space-y-5 pb-20 lg:pb-0">
      <PageHeader
        title={t.partnerOrdersTitle}
        description={
          <span className="inline-flex items-center gap-1">
            <bdi dir="ltr" style={LTR_STYLE}>
              {total}
            </bdi>
            <span>{countSuffix}</span>
          </span>
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/mes-commandes/importer">
                <Upload className="h-4 w-4 me-1.5 shrink-0" aria-hidden="true" />
                {t.importCsv}
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a href={exportHref} download="mes-commandes.csv" data-testid="export-orders-csv">
                <Download className="h-4 w-4 me-1.5 shrink-0" aria-hidden="true" />
                {t.exportCsv}
              </a>
            </Button>
            <Button asChild size="sm">
              <Link href="/nouvelle-commande">
                <PlusCircle className="h-4 w-4 me-1.5 shrink-0" aria-hidden="true" />
                {t.newOrderTitle}
              </Link>
            </Button>
          </div>
        }
      />

      {/* Status + Africa/Tunis creation date filter */}
      <form
        className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-3"
        method="GET"
        role="search"
        aria-label={t.partnerOrdersTitle}
      >
        <div className="flex min-w-[170px] flex-1 flex-col gap-1 sm:flex-initial sm:w-52">
          <label htmlFor="orders-filter-status" className="text-xs font-medium text-muted-foreground">
            {t.filterStatus}
          </label>
          <NativeSelect
            id="orders-filter-status"
            name="status"
            defaultValue={status ?? ""}
            className="w-full"
            aria-label={t.filterStatus}
          >
            <option value="">{t.allStatuses}</option>
            {ORDER_FILTER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {dict.statuses.order[s] ?? ORDER_STATUS_LABELS[s]}
              </option>
            ))}
          </NativeSelect>
        </div>

        <div className="flex min-w-[130px] flex-1 flex-col gap-1 sm:flex-initial sm:w-40">
          <label htmlFor="orders-filter-from" className="text-xs font-medium text-muted-foreground">
            {t.filterFrom}
          </label>
          <Input
            id="orders-filter-from"
            type="date"
            name="from"
            defaultValue={from ?? ""}
            dir="ltr"
            className="h-9"
          />
        </div>

        <div className="flex min-w-[130px] flex-1 flex-col gap-1 sm:flex-initial sm:w-40">
          <label htmlFor="orders-filter-to" className="text-xs font-medium text-muted-foreground">
            {t.filterTo}
          </label>
          <Input
            id="orders-filter-to"
            type="date"
            name="to"
            defaultValue={to ?? ""}
            dir="ltr"
            className="h-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" variant="outline" size="sm">
            {c.filter}
          </Button>
          {hasFilters && (
            <Button asChild variant="ghost" size="sm">
              <Link href="/mes-commandes">
                <X className="h-4 w-4 me-1" aria-hidden="true" />
                {t.resetFilters}
              </Link>
            </Button>
          )}
        </div>
      </form>

      {items.length === 0 ? (
        <EmptyState
          title={locale === "ar" ? "لا توجد طلبات" : locale === "en" ? "No orders" : "Aucune commande"}
          description={
            hasFilters
              ? t.noOrdersDesc
              : locale === "ar"
                ? "أنشئ طلبك الأول بعد تأكيده هاتفياً مع عميلك."
                : locale === "en"
                  ? "Create your first order after confirming with your customer."
                  : "Créez votre première commande après l'avoir confirmée avec votre client."
          }
          action={
            !hasFilters ? (
              <Button asChild size="sm">
                <Link href="/nouvelle-commande">
                  <PlusCircle className="h-4 w-4 me-1.5" aria-hidden="true" />
                  {t.newOrderTitle}
                </Link>
              </Button>
            ) : (
              <Button asChild variant="outline" size="sm">
                <Link href="/mes-commandes">{viewAllOrdersLabel}</Link>
              </Button>
            )
          }
        />
      ) : (
        <div className="rounded-xl border bg-card overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t.orderNumber}</TableHead>
                <TableHead>{t.customer}</TableHead>
                <TableHead className="hidden md:table-cell">{dict.products.productName}</TableHead>
                <TableHead>{t.totalAmount}</TableHead>
                <TableHead className="hidden sm:table-cell">{t.partnerEarning}</TableHead>
                <TableHead>{c.status}</TableHead>
                <TableHead className="hidden lg:table-cell">{t.orderDate}</TableHead>
                <TableHead className="w-[80px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((o) => (
                <TableRow key={o.id}>
                  <TableCell className="font-medium">
                    <bdi dir="ltr" style={LTR_STYLE}>
                      #{o.orderNumber}
                    </bdi>
                  </TableCell>
                  <TableCell>
                    <div>{o.customer.fullName}</div>
                    <div className="text-xs text-muted-foreground">
                      <bdi dir="ltr" style={LTR_STYLE}>
                        {o.customer.phone}
                      </bdi>
                    </div>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">
                    <span>{o.items[0]?.productName}</span>
                    {o.quantity > 1 ? (
                      <bdi dir="ltr" style={LTR_STYLE} className="ms-1">
                        {`×${o.quantity}`}
                      </bdi>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <bdi dir="ltr" style={LTR_STYLE}>
                      {formatPrice(Number(o.unitSellingPrice) * o.quantity)} {currencySymbol}
                    </bdi>
                  </TableCell>
                  <TableCell className="hidden font-medium text-primary sm:table-cell">
                    <bdi dir="ltr" style={LTR_STYLE}>
                      {formatPrice(o.partnerEarning)} {currencySymbol}
                    </bdi>
                  </TableCell>
                  <TableCell>
                    <OrderStatusBadge status={o.status} />
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground lg:table-cell">
                    <bdi dir="ltr" style={LTR_STYLE}>
                      {formatTunisShortDate(o.createdAt)}
                    </bdi>
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/mes-commandes/${o.id}`}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-sm font-medium hover:bg-accent transition-colors"
                      aria-label={`${trackLabel} #${o.orderNumber}`}
                    >
                      {trackLabel}{" "}
                      <ChevronRight
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} searchParams={paginationSearchParams} />
    </div>
  );
}
