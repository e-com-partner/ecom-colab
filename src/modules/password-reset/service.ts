import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { recordAudit } from "@/modules/audit/service";
import type { AuthLang } from "@/components/auth/auth-i18n";
import { buildPasswordResetUrl, type PasswordResetConfig } from "./config";
import { sendPasswordResetEmail } from "./mail";
import {
  roleRequiresStrongPassword,
  validatePasswordForRole,
  type PasswordValidationErrorCode,
} from "./schemas";

export const PASSWORD_RESET_TOKEN_TTL_MS = 60 * 60 * 1000;
export const MAX_RESET_TOKENS_PER_USER_PER_HOUR = 3;
export const BCRYPT_COST = 12;

export function generateResetToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashResetToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export type PasswordResetTx = Pick<Prisma.TransactionClient, "passwordResetToken">;

/**
 * Invalidates all unused password-reset tokens for a user inside an active transaction.
 */
export async function invalidateUserPasswordResetTokens(
  tx: PasswordResetTx,
  userId: string,
  now: Date = new Date(),
): Promise<number> {
  const result = await tx.passwordResetToken.updateMany({
    where: { userId, usedAt: null },
    data: { usedAt: now },
  });
  return result.count;
}

export type ProcessResetRequestResult =
  | { issued: true }
  | { issued: false; reason: "UNKNOWN_EMAIL" | "USER_DISABLED" | "DB_RATE_LIMIT" };

export async function processPasswordResetRequest(params: {
  email: string;
  lang: AuthLang;
  ip?: string | null;
  userAgent?: string | null;
  config: PasswordResetConfig;
  now?: Date;
  sendEmail?: typeof sendPasswordResetEmail;
}): Promise<ProcessResetRequestResult> {
  const now = params.now ?? new Date();
  const normalizedEmail = params.email.trim().toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: {
      id: true,
      email: true,
      firstName: true,
      status: true,
      role: true,
    },
  });

  if (!user) {
    return { issued: false, reason: "UNKNOWN_EMAIL" };
  }

  if (user.status !== "ACTIVE") {
    return { issued: false, reason: "USER_DISABLED" };
  }

  const oneHourAgo = new Date(now.getTime() - PASSWORD_RESET_TOKEN_TTL_MS);
  const recentCount = await prisma.passwordResetToken.count({
    where: {
      userId: user.id,
      createdAt: { gte: oneHourAgo },
    },
  });

  if (recentCount >= MAX_RESET_TOKENS_PER_USER_PER_HOUR) {
    return { issued: false, reason: "DB_RATE_LIMIT" };
  }

  const rawToken = generateResetToken();
  const tokenHash = hashResetToken(rawToken);
  const expiresAt = new Date(now.getTime() + PASSWORD_RESET_TOKEN_TTL_MS);

  await prisma.$transaction(async (tx) => {
    await invalidateUserPasswordResetTokens(tx, user.id, now);

    const created = await tx.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    await recordAudit(tx, {
      actorId: user.id,
      action: "PASSWORD_RESET_REQUESTED",
      entityType: "User",
      entityId: user.id,
      after: {
        tokenId: created.id,
        email: user.email,
        lang: params.lang,
      },
      ip: params.ip ?? null,
      userAgent: params.userAgent ?? null,
    });
  });

  const resetUrl = buildPasswordResetUrl(params.config.appBaseUrl, rawToken, params.lang);
  const deliver = params.sendEmail ?? sendPasswordResetEmail;
  try {
    await deliver({
      config: params.config,
      to: user.email,
      firstName: user.firstName,
      lang: params.lang,
      resetUrl,
    });
  } catch (err) {
    const errorName = err instanceof Error ? err.name : "UnknownError";
    console.error(`[password-reset] SMTP delivery failed (${errorName})`);
  }

  return { issued: true };
}

export type ResetTokenStatus =
  | { status: "valid"; requiresStrongPassword: boolean }
  | { status: "invalid" | "used" | "expired" };

export async function validateResetTokenStatus(
  rawToken: string | undefined | null,
  now: Date = new Date(),
): Promise<ResetTokenStatus> {
  const trimmed = rawToken?.trim() ?? "";
  if (!trimmed) {
    return { status: "invalid" };
  }

  const tokenHash = hashResetToken(trimmed);
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    select: {
      usedAt: true,
      expiresAt: true,
      user: {
        select: {
          status: true,
          role: true,
        },
      },
    },
  });

  if (!record || record.user.status !== "ACTIVE") {
    return { status: "invalid" };
  }
  if (record.usedAt !== null) {
    return { status: "used" };
  }
  if (record.expiresAt <= now) {
    return { status: "expired" };
  }

  return {
    status: "valid",
    requiresStrongPassword: roleRequiresStrongPassword(record.user.role),
  };
}

class ResetTokenConsumeError extends Error {}

export type ResetPasswordResult =
  | { ok: true }
  | {
      ok: false;
      code: "INVALID_OR_EXPIRED_TOKEN" | "PASSWORD_MISMATCH" | "WEAK_PASSWORD";
      validationCode?: PasswordValidationErrorCode;
      requiresStrongPassword?: boolean;
    };

export async function resetPasswordWithToken(params: {
  token: string;
  newPassword: string;
  confirmPassword: string;
  ip?: string | null;
  userAgent?: string | null;
  now?: Date;
}): Promise<ResetPasswordResult> {
  const now = params.now ?? new Date();
  const trimmedToken = params.token.trim();
  if (!trimmedToken) {
    return { ok: false, code: "INVALID_OR_EXPIRED_TOKEN" };
  }

  if (params.newPassword !== params.confirmPassword) {
    return { ok: false, code: "PASSWORD_MISMATCH" };
  }

  const tokenHash = hashResetToken(trimmedToken);
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      userId: true,
      usedAt: true,
      expiresAt: true,
      user: {
        select: {
          id: true,
          role: true,
          status: true,
        },
      },
    },
  });

  if (
    !record ||
    record.usedAt !== null ||
    record.expiresAt <= now ||
    record.user.status !== "ACTIVE"
  ) {
    return { ok: false, code: "INVALID_OR_EXPIRED_TOKEN" };
  }

  const pwValidation = validatePasswordForRole(params.newPassword, record.user.role);
  if (!pwValidation.valid) {
    return {
      ok: false,
      code: "WEAK_PASSWORD",
      validationCode: pwValidation.code,
      requiresStrongPassword: roleRequiresStrongPassword(record.user.role),
    };
  }

  const passwordHash = await bcrypt.hash(params.newPassword, BCRYPT_COST);

  try {
    await prisma.$transaction(async (tx) => {
      const consumed = await tx.passwordResetToken.updateMany({
        where: {
          id: record.id,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });
      if (consumed.count !== 1) {
        throw new ResetTokenConsumeError("Token already consumed or expired");
      }

      const userUpdated = await tx.user.updateMany({
        where: {
          id: record.userId,
          status: "ACTIVE",
        },
        data: { passwordHash },
      });
      if (userUpdated.count !== 1) {
        throw new ResetTokenConsumeError("User no longer active");
      }

      await tx.passwordResetToken.updateMany({
        where: {
          userId: record.userId,
          usedAt: null,
          id: { not: record.id },
        },
        data: { usedAt: now },
      });

      await recordAudit(tx, {
        actorId: record.userId,
        action: "PASSWORD_RESET_COMPLETED",
        entityType: "User",
        entityId: record.userId,
        after: { role: record.user.role },
        ip: params.ip ?? null,
        userAgent: params.userAgent ?? null,
      });
    });
  } catch (err) {
    if (err instanceof ResetTokenConsumeError) {
      return { ok: false, code: "INVALID_OR_EXPIRED_TOKEN" };
    }
    throw err;
  }

  return { ok: true };
}
