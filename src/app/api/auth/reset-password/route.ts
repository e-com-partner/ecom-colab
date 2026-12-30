import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, clientIpFrom } from "@/lib/rate-limit";
import { resetPasswordBodySchema } from "@/modules/password-reset/schemas";
import { resetPasswordWithToken } from "@/modules/password-reset/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const ip = clientIpFrom(req.headers);
  const userAgent = req.headers.get("user-agent") ?? null;

  const ipLimit = await checkRateLimit("PASSWORD_RESET_SUBMIT_IP", ip);
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { ok: false, code: "RATE_LIMITED", retryAfterSeconds: ipLimit.retryAfterSeconds },
      { status: 429 },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, code: "INVALID_OR_EXPIRED_TOKEN" },
      { status: 400 },
    );
  }

  const parsed = resetPasswordBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, code: "INVALID_OR_EXPIRED_TOKEN" },
      { status: 400 },
    );
  }

  const result = await resetPasswordWithToken({
    token: parsed.data.token,
    newPassword: parsed.data.newPassword,
    confirmPassword: parsed.data.confirmPassword,
    ip,
    userAgent,
  });

  if (!result.ok) {
    return NextResponse.json(result, { status: 400 });
  }

  return NextResponse.json({ ok: true }, { status: 200 });
}
