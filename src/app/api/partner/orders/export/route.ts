import { NextResponse } from "next/server";
import type { OrderStatus } from "@prisma/client";
import { requirePartnerApi } from "@/lib/partner-api-auth";
import { getServerLocale } from "@/lib/i18n/server";
import { ORDER_FILTER_STATUSES } from "@/modules/orders/labels";
import { exportPartnerOrdersCsv } from "@/modules/orders/import-service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const authResult = await requirePartnerApi();
  if (!authResult.ok) return authResult.response;

  const { searchParams } = new URL(request.url);
  const rawStatus = searchParams.get("status") ?? undefined;
  const status =
    rawStatus && (ORDER_FILTER_STATUSES as string[]).includes(rawStatus)
      ? (rawStatus as OrderStatus)
      : undefined;
  const from = searchParams.get("from")?.trim() || undefined;
  const to = searchParams.get("to")?.trim() || undefined;

  const locale = await getServerLocale();
  const csv = await exportPartnerOrdersCsv(
    authResult.user.partnerId,
    { status, from, to },
    locale,
  );

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="mes-commandes.csv"',
      "Cache-Control": "no-store",
    },
  });
}
