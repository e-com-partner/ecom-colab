import { NextResponse } from "next/server";
import { requirePartnerApi } from "@/lib/partner-api-auth";
import { getServerLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionaries";
import {
  CSV_IMPORT_MAX_BYTES,
  previewPartnerOrderImport,
} from "@/modules/orders/import-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const authResult = await requirePartnerApi();
  if (!authResult.ok) return authResult.response;

  const locale = await getServerLocale();
  const cDict = getDictionary(locale).orders.csvImport;

  try {
    const contentType = request.headers.get("content-type") ?? "";
    let rawText = "";
    let byteLength = 0;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json(
          { ok: false, errorCode: "EMPTY_FILE", error: cDict.errEmptyFile },
          { status: 400 },
        );
      }
      byteLength = file.size;
      if (byteLength > CSV_IMPORT_MAX_BYTES) {
        return NextResponse.json(
          { ok: false, errorCode: "FILE_TOO_LARGE", error: cDict.errFileTooLarge },
          { status: 400 },
        );
      }
      rawText = await file.text();
    } else {
      const body = (await request.json().catch(() => null)) as { csvText?: unknown } | null;
      if (!body || typeof body.csvText !== "string") {
        return NextResponse.json(
          { ok: false, errorCode: "EMPTY_FILE", error: cDict.errEmptyFile },
          { status: 400 },
        );
      }
      rawText = body.csvText;
      byteLength = Buffer.byteLength(rawText, "utf8");
    }

    const result = await previewPartnerOrderImport(
      authResult.user.partnerId,
      rawText,
      locale,
      byteLength,
    );
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch {
    return NextResponse.json(
      { ok: false, error: cDict.errServerUnexpected },
      { status: 500 },
    );
  }
}
