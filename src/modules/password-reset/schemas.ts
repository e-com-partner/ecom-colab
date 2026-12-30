import { z } from "zod";
import type { Role } from "@prisma/client";

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  lang: z.enum(["fr", "ar", "en"]).optional().default("fr"),
});

export const resetPasswordBodySchema = z.object({
  token: z.string().trim().min(1).max(256),
  newPassword: z.string(),
  confirmPassword: z.string(),
});

export const STRONG_PASSWORD_ROLES: ReadonlySet<Role> = new Set([
  "SUPER_ADMIN",
  "ADMIN",
  "CONFIRMATION_AGENT",
]);

export function roleRequiresStrongPassword(role: Role): boolean {
  return STRONG_PASSWORD_ROLES.has(role);
}

export type PasswordValidationErrorCode =
  | "TOO_SHORT"
  | "TOO_LONG"
  | "MISSING_UPPERCASE"
  | "MISSING_LOWERCASE"
  | "MISSING_DIGIT";

export type PasswordValidationResult =
  | { valid: true }
  | { valid: false; code: PasswordValidationErrorCode };

/**
 * Enforces role-specific password strength:
 * - PARTNER: 8 to 128 characters
 * - SUPER_ADMIN, ADMIN, CONFIRMATION_AGENT: 8 to 128 characters + uppercase + lowercase + digit
 */
export function validatePasswordForRole(
  password: string,
  role: Role,
): PasswordValidationResult {
  if (password.length < 8) {
    return { valid: false, code: "TOO_SHORT" };
  }
  if (password.length > 128) {
    return { valid: false, code: "TOO_LONG" };
  }
  if (roleRequiresStrongPassword(role)) {
    if (!/[A-Z]/.test(password)) {
      return { valid: false, code: "MISSING_UPPERCASE" };
    }
    if (!/[a-z]/.test(password)) {
      return { valid: false, code: "MISSING_LOWERCASE" };
    }
    if (!/[0-9]/.test(password)) {
      return { valid: false, code: "MISSING_DIGIT" };
    }
  }
  return { valid: true };
}
