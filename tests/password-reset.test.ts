import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import type { Prisma } from "@prisma/client";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { __resetRateLimit, checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { prisma } from "@/lib/prisma";
import {
  buildPasswordResetUrl,
  getPasswordResetConfig,
} from "@/modules/password-reset/config";
import { buildPasswordResetEmail } from "@/modules/password-reset/mail";
import { validatePasswordForRole } from "@/modules/password-reset/schemas";
import {
  BCRYPT_COST,
  hashResetToken,
  invalidateUserPasswordResetTokens,
  processPasswordResetRequest,
  resetPasswordWithToken,
  validateResetTokenStatus,
} from "@/modules/password-reset/service";

const afterCallbacks: Array<() => Promise<void> | void> = [];

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return {
    ...actual,
    after: (fn: () => Promise<void> | void) => {
      afterCallbacks.push(fn);
    },
  };
});

import { POST as forgotPasswordPost } from "@/app/api/auth/forgot-password/route";
import { POST as resetPasswordPost } from "@/app/api/auth/reset-password/route";

function randomStrongPassword(): string {
  return `${crypto.randomBytes(12).toString("base64url")}Aa1`;
}

function randomLowercaseAlpha(length = 10): string {
  const bytes = crypto.randomBytes(length);
  return Array.from(bytes, (b) => String.fromCharCode(97 + (b % 26))).join("");
}

function randomUppercaseAlpha(length = 10): string {
  const bytes = crypto.randomBytes(length);
  return Array.from(bytes, (b) => String.fromCharCode(65 + (b % 26))).join("");
}

const TEST_CONFIG = {
  smtpUser: "noreply@example.test",
  smtpAppPassword: crypto.randomBytes(12).toString("hex"),
  smtpHost: "127.0.0.1",
  smtpPort: 2525,
  appBaseUrl: "https://e-com-partner.vercel.app",
};

describe("password-reset config & link building", () => {
  it("returns null when required env vars are missing or empty", () => {
    const appSecret = crypto.randomBytes(12).toString("hex");
    expect(getPasswordResetConfig({})).toBeNull();
    expect(
      getPasswordResetConfig({
        SMTP_USER: "noreply@example.test",
        SMTP_APP_PASSWORD: "",
        APP_BASE_URL: "https://e-com-partner.vercel.app",
      }),
    ).toBeNull();
    expect(
      getPasswordResetConfig({
        SMTP_USER: "noreply@example.test",
        SMTP_APP_PASSWORD: appSecret,
        APP_BASE_URL: "",
      }),
    ).toBeNull();
  });

  it("reads defaults for SMTP_HOST and SMTP_PORT and builds URL from APP_BASE_URL", () => {
    const appSecret = crypto.randomBytes(12).toString("hex");
    const cfg = getPasswordResetConfig({
      SMTP_USER: "noreply@example.test",
      SMTP_APP_PASSWORD: appSecret,
      APP_BASE_URL: "https://e-com-partner.vercel.app/",
    });
    expect(cfg).toEqual({
      smtpUser: "noreply@example.test",
      smtpAppPassword: appSecret,
      smtpHost: "smtp.gmail.com",
      smtpPort: 465,
      appBaseUrl: "https://e-com-partner.vercel.app",
    });

    const url = buildPasswordResetUrl(cfg!.appBaseUrl, "abc_token-123", "ar");
    expect(url).toBe(
      "https://e-com-partner.vercel.app/reinitialiser-mot-de-passe?token=abc_token-123&lang=ar",
    );

    expect(buildPasswordResetUrl(cfg!.appBaseUrl, "abc_token-123", "fr")).toBe(
      "https://e-com-partner.vercel.app/reinitialiser-mot-de-passe?token=abc_token-123&lang=fr",
    );
    expect(buildPasswordResetUrl(cfg!.appBaseUrl, "abc_token-123", "en")).toBe(
      "https://e-com-partner.vercel.app/reinitialiser-mot-de-passe?token=abc_token-123&lang=en",
    );
  });
});

describe("password-reset email templates", () => {
  it("renders FR, AR (RTL), and EN emails mentioning 1h single-use and ignore notice", () => {
    const url = "https://e-com-partner.vercel.app/reinitialiser-mot-de-passe?token=tok";

    const fr = buildPasswordResetEmail({ lang: "fr", resetUrl: url, firstName: "Sami" });
    expect(fr.subject).toContain("mot de passe");
    expect(fr.text).toContain("1 heure");
    expect(fr.text).toContain("une seule fois");
    expect(fr.text).toContain("ignorer");
    expect(fr.html).toContain(url);

    const ar = buildPasswordResetEmail({ lang: "ar", resetUrl: url, firstName: "سامي" });
    expect(ar.html).toContain('dir="rtl"');
    expect(ar.text).toContain("ساعة واحدة");
    expect(ar.text).toContain("مرة واحدة");
    expect(ar.text).toContain("تجاهل");

    const en = buildPasswordResetEmail({ lang: "en", resetUrl: url, firstName: "Sami" });
    expect(en.subject).toContain("Reset your password");
    expect(en.text).toContain("1 hour");
    expect(en.text).toContain("once");
    expect(en.text).toContain("ignore");
  });
});

describe("password-reset role password rules", () => {
  it("allows 8..128 chars for PARTNER without uppercase/digit", () => {
    expect(validatePasswordForRole(randomLowercaseAlpha(10), "PARTNER")).toEqual({ valid: true });
    expect(validatePasswordForRole(randomLowercaseAlpha(5), "PARTNER")).toEqual({
      valid: false,
      code: "TOO_SHORT",
    });
    expect(validatePasswordForRole(randomLowercaseAlpha(129), "PARTNER")).toEqual({
      valid: false,
      code: "TOO_LONG",
    });
  });

  it("requires uppercase, lowercase, and digit for SUPER_ADMIN, ADMIN, CONFIRMATION_AGENT", () => {
    for (const role of ["SUPER_ADMIN", "ADMIN", "CONFIRMATION_AGENT"] as const) {
      expect(validatePasswordForRole(`${randomLowercaseAlpha(9)}1`, role)).toEqual({
        valid: false,
        code: "MISSING_UPPERCASE",
      });
      expect(validatePasswordForRole(`${randomUppercaseAlpha(9)}1`, role)).toEqual({
        valid: false,
        code: "MISSING_LOWERCASE",
      });
      expect(
        validatePasswordForRole(`${randomUppercaseAlpha(5)}${randomLowercaseAlpha(5)}`, role),
      ).toEqual({
        valid: false,
        code: "MISSING_DIGIT",
      });
      expect(validatePasswordForRole(randomStrongPassword(), role)).toEqual({ valid: true });
    }
  });
});

describe("password-reset rate limits", () => {
  beforeEach(() => {
    __resetRateLimit();
  });

  it("enforces 5/hour per IP and 3/hour per email for requests, and 10/15min per IP for submits", async () => {
    const now = new Date("2026-12-30T10:00:00.000Z");

    expect(RATE_LIMITS.PASSWORD_RESET_REQUEST_IP).toEqual({ limit: 5, windowSeconds: 3600 });
    expect(RATE_LIMITS.PASSWORD_RESET_REQUEST_EMAIL).toEqual({ limit: 3, windowSeconds: 3600 });
    expect(RATE_LIMITS.PASSWORD_RESET_SUBMIT_IP).toEqual({ limit: 10, windowSeconds: 900 });

    for (let i = 0; i < 5; i++) {
      expect((await checkRateLimit("PASSWORD_RESET_REQUEST_IP", "1.2.3.4", now)).allowed).toBe(true);
    }
    expect((await checkRateLimit("PASSWORD_RESET_REQUEST_IP", "1.2.3.4", now)).allowed).toBe(false);

    for (let i = 0; i < 3; i++) {
      expect(
        (await checkRateLimit("PASSWORD_RESET_REQUEST_EMAIL", "u@example.test", now)).allowed,
      ).toBe(true);
    }
    expect(
      (await checkRateLimit("PASSWORD_RESET_REQUEST_EMAIL", "u@example.test", now)).allowed,
    ).toBe(false);

    for (let i = 0; i < 10; i++) {
      expect((await checkRateLimit("PASSWORD_RESET_SUBMIT_IP", "1.2.3.4", now)).allowed).toBe(true);
    }
    expect((await checkRateLimit("PASSWORD_RESET_SUBMIT_IP", "1.2.3.4", now)).allowed).toBe(false);
  });
});

describe("password-reset service & routes", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.restoreAllMocks();
    __resetRateLimit();
    afterCallbacks.length = 0;
    process.env = { ...originalEnv };
  });

  it("route returns 503 UNAVAILABLE when SMTP/APP_BASE_URL config is missing", async () => {
    delete process.env.SMTP_USER;
    delete process.env.SMTP_APP_PASSWORD;
    delete process.env.APP_BASE_URL;

    const req = new NextRequest("http://localhost:3000/api/auth/forgot-password", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "partner@example.test", lang: "fr" }),
    });

    const res = await forgotPasswordPost(req);
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body).toEqual({ ok: false, code: "UNAVAILABLE" });
    expect(afterCallbacks).toHaveLength(0);
  });

  it("route returns identical 200 and schedules lookup inside after() using APP_BASE_URL (ignoring Host header)", async () => {
    process.env.SMTP_USER = TEST_CONFIG.smtpUser;
    process.env.SMTP_APP_PASSWORD = TEST_CONFIG.smtpAppPassword;
    process.env.APP_BASE_URL = TEST_CONFIG.appBaseUrl;

    const findUniqueSpy = vi.spyOn(prisma.user, "findUnique").mockResolvedValue(null);

    const req = new NextRequest("http://localhost:3000/api/auth/forgot-password", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        host: "evil.attacker.example",
        "x-forwarded-for": "10.0.0.1",
      },
      body: JSON.stringify({ email: "unknown@example.test", lang: "fr" }),
    });

    const res = await forgotPasswordPost(req);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    // Lookup did NOT happen before response returned
    expect(findUniqueSpy).not.toHaveBeenCalled();
    expect(afterCallbacks).toHaveLength(1);

    await afterCallbacks[0]!();
    expect(findUniqueSpy).toHaveBeenCalledTimes(1);
  });

  it("route enforces IP (5/h) and email (3/h) rate limits on forgot-password and IP (10/15m) on reset-password", async () => {
    process.env.SMTP_USER = TEST_CONFIG.smtpUser;
    process.env.SMTP_APP_PASSWORD = TEST_CONFIG.smtpAppPassword;
    process.env.APP_BASE_URL = TEST_CONFIG.appBaseUrl;

    for (let i = 0; i < 3; i++) {
      const req = new NextRequest("http://localhost:3000/api/auth/forgot-password", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "20.0.0.1" },
        body: JSON.stringify({ email: "same@example.test" }),
      });
      expect((await forgotPasswordPost(req)).status).toBe(200);
    }

    const emailBlockedReq = new NextRequest("http://localhost:3000/api/auth/forgot-password", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "20.0.0.2" },
      body: JSON.stringify({ email: "same@example.test" }),
    });
    expect((await forgotPasswordPost(emailBlockedReq)).status).toBe(429);

    for (let i = 0; i < 5; i++) {
      const req = new NextRequest("http://localhost:3000/api/auth/forgot-password", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "30.0.0.1" },
        body: JSON.stringify({ email: `u${i}@example.test` }),
      });
      expect((await forgotPasswordPost(req)).status).toBe(200);
    }
    const ipBlockedReq = new NextRequest("http://localhost:3000/api/auth/forgot-password", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "30.0.0.1" },
      body: JSON.stringify({ email: "u99@example.test" }),
    });
    expect((await forgotPasswordPost(ipBlockedReq)).status).toBe(429);

    vi.spyOn(prisma.passwordResetToken, "findUnique").mockResolvedValue(null);
    const badSubmitPassword = randomStrongPassword();
    for (let i = 0; i < 10; i++) {
      const req = new NextRequest("http://localhost:3000/api/auth/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "40.0.0.1" },
        body: JSON.stringify({
          token: "bad",
          newPassword: badSubmitPassword,
          confirmPassword: badSubmitPassword,
        }),
      });
      expect((await resetPasswordPost(req)).status).toBe(400);
    }
    const submitBlockedReq = new NextRequest("http://localhost:3000/api/auth/reset-password", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "40.0.0.1" },
      body: JSON.stringify({
        token: "bad",
        newPassword: badSubmitPassword,
        confirmPassword: badSubmitPassword,
      }),
    });
    expect((await resetPasswordPost(submitBlockedReq)).status).toBe(429);
  });

  it("does not issue token or send email for unknown or disabled users", async () => {
    const sendEmail = vi.fn();
    const txSpy = vi.spyOn(prisma, "$transaction");

    vi.spyOn(prisma.user, "findUnique").mockResolvedValueOnce(null);
    const unknownRes = await processPasswordResetRequest({
      email: "nobody@example.test",
      lang: "fr",
      config: TEST_CONFIG,
      sendEmail,
    });
    expect(unknownRes).toEqual({ issued: false, reason: "UNKNOWN_EMAIL" });

    vi.spyOn(prisma.user, "findUnique").mockResolvedValueOnce({
      id: "u-disabled",
      email: "disabled@example.test",
      firstName: "Ali",
      status: "DISABLED",
      role: "PARTNER",
    } as never);
    const disabledRes = await processPasswordResetRequest({
      email: "disabled@example.test",
      lang: "fr",
      config: TEST_CONFIG,
      sendEmail,
    });
    expect(disabledRes).toEqual({ issued: false, reason: "USER_DISABLED" });
    expect(sendEmail).not.toHaveBeenCalled();
    expect(txSpy).not.toHaveBeenCalled();
  });

  it("enforces DB cap of 3 tokens per user per hour", async () => {
    const sendEmail = vi.fn();
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "u-1",
      email: "u1@example.test",
      firstName: "Sami",
      status: "ACTIVE",
      role: "PARTNER",
    } as never);
    vi.spyOn(prisma.passwordResetToken, "count").mockResolvedValue(3);
    const txSpy = vi.spyOn(prisma, "$transaction");

    const res = await processPasswordResetRequest({
      email: "u1@example.test",
      lang: "fr",
      config: TEST_CONFIG,
      sendEmail,
    });
    expect(res).toEqual({ issued: false, reason: "DB_RATE_LIMIT" });
    expect(txSpy).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("stores SHA-256 hash only, invalidates older unused tokens, audits without token/link, and builds APP_BASE_URL link", async () => {
    const sendEmail = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "u-active",
      email: "partner@example.test",
      firstName: "Nour",
      status: "ACTIVE",
      role: "PARTNER",
    } as never);
    vi.spyOn(prisma.passwordResetToken, "count").mockResolvedValue(1);

    const updateManyMock = vi.fn().mockResolvedValue({ count: 1 });
    let savedHash = "";
    const createMock = vi.fn().mockImplementation(async (args: { data: { tokenHash: string } }) => {
      savedHash = args.data.tokenHash;
      return { id: "tok-id-1" };
    });
    const auditCreateMock = vi.fn().mockResolvedValue({ id: "aud-1" });

    vi.spyOn(prisma, "$transaction").mockImplementation(async (cb) => {
      const tx = {
        passwordResetToken: {
          updateMany: updateManyMock,
          create: createMock,
        },
        auditLog: {
          create: auditCreateMock,
        },
      } as unknown as Prisma.TransactionClient;
      if (typeof cb === "function") {
        return await cb(tx);
      }
      throw new Error("Expected interactive transaction");
    });

    const res = await processPasswordResetRequest({
      email: "partner@example.test",
      lang: "en",
      ip: "1.2.3.4",
      config: TEST_CONFIG,
      sendEmail,
    });
    expect(res).toEqual({ issued: true });
    expect(updateManyMock).toHaveBeenCalledWith({
      where: { userId: "u-active", usedAt: null },
      data: { usedAt: expect.any(Date) },
    });
    expect(sendEmail).toHaveBeenCalledTimes(1);
    const sentUrl = sendEmail.mock.calls[0]![0].resetUrl as string;
    const rawToken = new URL(sentUrl).searchParams.get("token")!;
    expect(rawToken).toBeTruthy();
    expect(Buffer.from(rawToken, "base64url").length).toBe(32);
    expect(savedHash).toBe(hashResetToken(rawToken));
    expect(savedHash).not.toBe(rawToken);
    expect(sentUrl.startsWith(TEST_CONFIG.appBaseUrl)).toBe(true);

    const auditPayload = JSON.stringify(auditCreateMock.mock.calls[0]![0]);
    expect(auditPayload).toContain("PASSWORD_RESET_REQUESTED");
    expect(auditPayload).not.toContain(rawToken);
    expect(auditPayload).not.toContain(savedHash);
    expect(auditPayload).not.toContain(sentUrl);
  });

  it("rejects expired, reused, and older invalidated tokens", async () => {
    const now = new Date("2026-12-30T12:00:00.000Z");

    vi.spyOn(prisma.passwordResetToken, "findUnique").mockResolvedValueOnce({
      id: "t-exp",
      userId: "u-1",
      usedAt: null,
      expiresAt: new Date("2026-12-30T11:59:59.000Z"),
      user: { id: "u-1", role: "PARTNER", status: "ACTIVE" },
    } as never);
    expect(await validateResetTokenStatus("tok-exp", now)).toEqual({ status: "expired" });

    vi.spyOn(prisma.passwordResetToken, "findUnique").mockResolvedValueOnce({
      id: "t-exp",
      userId: "u-1",
      usedAt: null,
      expiresAt: new Date("2026-12-30T11:59:59.000Z"),
      user: { id: "u-1", role: "PARTNER", status: "ACTIVE" },
    } as never);
    const partnerResetPw = randomLowercaseAlpha(10);
    expect(
      await resetPasswordWithToken({
        token: "tok-exp",
        newPassword: partnerResetPw,
        confirmPassword: partnerResetPw,
        now,
      }),
    ).toEqual({ ok: false, code: "INVALID_OR_EXPIRED_TOKEN" });

    vi.spyOn(prisma.passwordResetToken, "findUnique").mockResolvedValueOnce({
      id: "t-used",
      userId: "u-1",
      usedAt: new Date("2026-12-30T11:30:00.000Z"),
      expiresAt: new Date("2026-12-30T12:30:00.000Z"),
      user: { id: "u-1", role: "PARTNER", status: "ACTIVE" },
    } as never);
    expect(await validateResetTokenStatus("tok-used", now)).toEqual({ status: "used" });

    vi.spyOn(prisma.passwordResetToken, "findUnique").mockResolvedValueOnce({
      id: "t-used",
      userId: "u-1",
      usedAt: new Date("2026-12-30T11:30:00.000Z"),
      expiresAt: new Date("2026-12-30T12:30:00.000Z"),
      user: { id: "u-1", role: "PARTNER", status: "ACTIVE" },
    } as never);
    expect(
      await resetPasswordWithToken({
        token: "tok-used",
        newPassword: partnerResetPw,
        confirmPassword: partnerResetPw,
        now,
      }),
    ).toEqual({ ok: false, code: "INVALID_OR_EXPIRED_TOKEN" });
  });

  it("allows only one winner on two concurrent submits and hashes with bcrypt cost 12", async () => {
    const now = new Date("2026-12-30T12:00:00.000Z");
    const rawToken = crypto.randomBytes(32).toString("base64url");
    let tokenUsed = false;
    let storedPasswordHash = "";
    const auditActions: string[] = [];

    vi.spyOn(prisma.passwordResetToken, "findUnique").mockImplementation((() =>
      Promise.resolve({
        id: "t-race",
        userId: "u-admin",
        usedAt: tokenUsed ? now : null,
        expiresAt: new Date("2026-12-30T13:00:00.000Z"),
        user: { id: "u-admin", role: "ADMIN", status: "ACTIVE" },
      })) as unknown as typeof prisma.passwordResetToken.findUnique);

    vi.spyOn(prisma, "$transaction").mockImplementation(async (cb) => {
      const tx = {
        passwordResetToken: {
          updateMany: async (args: { where: { id?: string | { not: string }; usedAt: null } }) => {
            if (args.where.id === "t-race") {
              if (tokenUsed) return { count: 0 };
              tokenUsed = true;
              return { count: 1 };
            }
            return { count: 0 };
          },
        },
        user: {
          updateMany: async (args: { data: { passwordHash: string } }) => {
            storedPasswordHash = args.data.passwordHash;
            return { count: 1 };
          },
        },
        auditLog: {
          create: async (args: { data: { action: string } }) => {
            auditActions.push(args.data.action);
            return { id: "aud-done" };
          },
        },
      } as unknown as Prisma.TransactionClient;
      if (typeof cb === "function") {
        return await cb(tx);
      }
      throw new Error("Expected interactive transaction");
    });

    const racePw1 = randomStrongPassword();
    const racePw2 = randomStrongPassword();
    const [res1, res2] = await Promise.all([
      resetPasswordWithToken({
        token: rawToken,
        newPassword: racePw1,
        confirmPassword: racePw1,
        now,
      }),
      resetPasswordWithToken({
        token: rawToken,
        newPassword: racePw2,
        confirmPassword: racePw2,
        now,
      }),
    ]);

    const outcomes = [res1.ok, res2.ok].sort();
    expect(outcomes).toEqual([false, true]);
    expect(auditActions).toEqual(["PASSWORD_RESET_COMPLETED"]);
    expect(bcrypt.getRounds(storedPasswordHash)).toBe(BCRYPT_COST);
  });

  it("rejects weak admin password in resetPasswordWithToken without consuming the token", async () => {
    const now = new Date("2026-12-30T12:00:00.000Z");
    vi.spyOn(prisma.passwordResetToken, "findUnique").mockResolvedValue({
      id: "t-admin",
      userId: "u-admin",
      usedAt: null,
      expiresAt: new Date("2026-12-30T13:00:00.000Z"),
      user: { id: "u-admin", role: "ADMIN", status: "ACTIVE" },
    } as never);
    const txSpy = vi.spyOn(prisma, "$transaction");

    const weakAdminPw = randomLowercaseAlpha(12);
    const res = await resetPasswordWithToken({
      token: "valid-token",
      newPassword: weakAdminPw,
      confirmPassword: weakAdminPw,
      now,
    });

    expect(res).toEqual({
      ok: false,
      code: "WEAK_PASSWORD",
      validationCode: "MISSING_UPPERCASE",
      requiresStrongPassword: true,
    });
    expect(txSpy).not.toHaveBeenCalled();
  });

  it("invalidateUserPasswordResetTokens marks all unused tokens used inside the transaction", async () => {
    const now = new Date("2026-12-30T15:00:00.000Z");
    const updateMany = vi.fn().mockResolvedValue({ count: 2 });
    const count = await invalidateUserPasswordResetTokens(
      { passwordResetToken: { updateMany } } as unknown as Prisma.TransactionClient,
      "u-42",
      now,
    );
    expect(count).toBe(2);
    expect(updateMany).toHaveBeenCalledWith({
      where: { userId: "u-42", usedAt: null },
      data: { usedAt: now },
    });
  });
});
