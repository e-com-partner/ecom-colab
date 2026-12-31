import { NextResponse } from "next/server";
import { requirePartnerApi } from "@/lib/partner-api-auth";
import { buildPartnerAssignedProductsCsv } from "@/modules/orders/import-service";

export const dynamic = "force-dynamic";

export async function GET() {
  const authResult = await requirePartnerApi();
  if (!authResult.ok) return authResult.response;

  const csv = await buildPartnerAssignedProductsCsv(authResult.user.partnerId);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="mes-produits-assignes.csv"',
      "Cache-Control": "no-store",
    },
  });
}
