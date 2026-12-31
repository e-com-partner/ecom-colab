import { NextResponse } from "next/server";
import { requirePartnerApi } from "@/lib/partner-api-auth";
import { buildImportTemplateCsv } from "@/modules/orders/import-service";

export const dynamic = "force-dynamic";

export async function GET() {
  const authResult = await requirePartnerApi();
  if (!authResult.ok) return authResult.response;

  const csv = buildImportTemplateCsv();
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="modele-import-commandes.csv"',
      "Cache-Control": "no-store",
    },
  });
}
