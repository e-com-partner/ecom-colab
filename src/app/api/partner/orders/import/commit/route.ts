import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requirePartnerApi } from "@/lib/partner-api-auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { getServerLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionaries";
import {
  commitPartnerOrderImportChunk,
  type CsvCommitRowPayload,
} from "@/modules/orders/import-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const authResult = await requirePartnerApi();
  if (!authResult.ok) return authResult.response;

  const locale = await getServerLocale();
  const cDict = getDictionary(locale).orders.csvImport;

  const limit = await checkRateLimit("ORDER_CSV_IMPORT", authResult.user.partnerId);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: cDict.errRateLimited.replace(
          "{seconds}",
          String(limit.retryAfterSeconds),
        ),
        retryAfterSeconds: limit.retryAfterSeconds,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  try {
    const body = (await request.json().catch(() => null)) as {
      rows?: CsvCommitRowPayload[];
      confirmationAccepted?: boolean;
      confirmationText?: string;
    } | null;

    if (!body) {
      return NextResponse.json(
        { ok: false, error: cDict.errNoValidSelected },
        { status: 400 },
      );
    }

    const result = await commitPartnerOrderImportChunk({
      partnerId: authResult.user.partnerId,
      actorId: authResult.user.id,
      rows: Array.isArray(body.rows) ? body.rows : [],
      confirmationAccepted: body.confirmationAccepted === true,
      confirmationText: String(body.confirmationText ?? ""),
      locale,
    });

    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error },
        { status: result.status },
      );
    }

    if (result.created.length > 0) {
      revalidatePath("/mes-commandes");
      revalidatePath("/mes-performances");
      revalidatePath("/tableau-de-bord");
      revalidatePath("/dashboard");
      revalidatePath("/confirmation");
    }

    return NextResponse.json(result, { status: 200 });
  } catch {
    return NextResponse.json(
      { ok: false, error: cDict.errServerUnexpected },
      { status: 500 },
    );
  }
}
