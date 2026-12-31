import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import type { SessionUser } from "@/lib/rbac";
import { getPartnerStatus } from "@/modules/partners/queries";

export type PartnerApiAuthResult =
  | { ok: true; user: SessionUser & { partnerId: string } }
  | { ok: false; response: NextResponse };

/** Ensures an active authenticated PARTNER session for API route handlers. */
export async function requirePartnerApi(): Promise<PartnerApiAuthResult> {
  const session = await auth();
  if (!session?.user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  const user = session.user as SessionUser;
  if (user.role !== "PARTNER" || !user.partnerId) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }
  const status = await getPartnerStatus(user.partnerId);
  if (status !== "ACTIVE") {
    return {
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }
  return { ok: true, user: user as SessionUser & { partnerId: string } };
}
