import { after, NextRequest, NextResponse } from "next/server";
import { checkRateLimit, clientIpFrom } from "@/lib/rate-limit";
import { getPasswordResetConfig } from "@/modules/password-reset/config";
import { forgotPasswordSchema } from "@/modules/password-reset/schemas";
import { processPasswordResetRequest } from "@/modules/password-reset/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const config = getPasswordResetConfig();
  if (!config) {
    return NextResponse.json(
      { ok: false, code: "UNAVAILABLE" },
      { status: 503 },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, code: "INVALID_EMAIL" },
      { status: 400 },
    );
  }

  const parsed = forgotPasswordSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, code: "INVALID_EMAIL" },
      { status: 400 },
    );
  }

  const ip = clientIpFrom(req.headers);
  const userAgent = req.headers.get("user-agent") ?? null;

  const [ipLimit, emailLimit] = await Promise.all([
    checkRateLimit("PASSWORD_RESET_REQUEST_IP", ip),
    checkRateLimit("PASSWORD_RESET_REQUEST_EMAIL", parsed.data.email),
  ]);

  if (!ipLimit.allowed || !emailLimit.allowed) {
    const retryAfterSeconds = !ipLimit.allowed
      ? ipLimit.retryAfterSeconds
      : emailLimit.retryAfterSeconds;
    return NextResponse.json(
      { ok: false, code: "RATE_LIMITED", retryAfterSeconds },
      { status: 429 },
    );
  }

  after(async () => {
    await processPasswordResetRequest({
      email: parsed.data.email,
      lang: parsed.data.lang,
      ip,
      userAgent,
      config,
    });
  });

  return NextResponse.json({ ok: true }, { status: 200 });
}
