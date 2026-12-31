import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { __setRateLimitStore, checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

const prisma = new PrismaClient();
const prefix = `rl-int-${Date.now()}`;

describe("RateLimitBucket — PostgreSQL persistent store integration", () => {
  beforeEach(async () => {
    __setRateLimitStore(null);
    await prisma.rateLimitBucket.deleteMany({
      where: { key: { contains: prefix } },
    });
  });

  afterAll(async () => {
    await prisma.rateLimitBucket.deleteMany({
      where: { key: { contains: prefix } },
    });
    await prisma.$disconnect();
  });

  it("persists login, register, and password-reset attempt counters atomically across calls", async () => {
    const now = new Date("2026-12-31T10:00:00.000Z");

    // REGISTER: limit 5
    for (let i = 1; i <= RATE_LIMITS.REGISTER.limit; i++) {
      const dec = await checkRateLimit("REGISTER", `${prefix}-reg`, now);
      expect(dec.allowed).toBe(true);
      expect(dec.remaining).toBe(RATE_LIMITS.REGISTER.limit - i);
    }
    const blockedReg = await checkRateLimit("REGISTER", `${prefix}-reg`, now);
    expect(blockedReg.allowed).toBe(false);
    expect(blockedReg.remaining).toBe(0);

    const row = await prisma.rateLimitBucket.findUniqueOrThrow({
      where: { key: `REGISTER:${prefix}-reg` },
    });
    expect(row.count).toBe(RATE_LIMITS.REGISTER.limit + 1);

    // LOGIN_ACCOUNT + PASSWORD_RESET_REQUEST_EMAIL persist and reset on new window
    const r1 = await checkRateLimit("LOGIN_ACCOUNT", `${prefix}:a@example.test`, now);
    expect(r1.allowed).toBe(true);
    const resetReq = await checkRateLimit("PASSWORD_RESET_REQUEST_EMAIL", `${prefix}@example.test`, now);
    expect(resetReq.allowed).toBe(true);

    const nextWindow = new Date(now.getTime() + RATE_LIMITS.LOGIN_ACCOUNT.windowSeconds * 1000 + 1000);
    const rNext = await checkRateLimit("LOGIN_ACCOUNT", `${prefix}:a@example.test`, nextWindow);
    expect(rNext.allowed).toBe(true);
    expect(rNext.remaining).toBe(RATE_LIMITS.LOGIN_ACCOUNT.limit - 1);
  });
});
