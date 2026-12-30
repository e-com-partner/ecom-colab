import type { AuthLang } from "@/components/auth/auth-i18n";

export type PasswordResetConfig = {
  smtpUser: string;
  smtpAppPassword: string;
  smtpHost: string;
  smtpPort: number;
  appBaseUrl: string;
};

/**
 * Normalizes APP_BASE_URL into an origin string (never read from Host headers).
 */
export function normalizeAppBaseUrl(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, "");
    return cleanPath ? `${parsed.origin}${cleanPath}` : parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Reads Gmail SMTP + APP_BASE_URL settings from env.
 * Returns null when required configuration is missing or invalid.
 */
export function getPasswordResetConfig(
  env: Record<string, string | undefined> = process.env,
): PasswordResetConfig | null {
  const smtpUser = env.SMTP_USER?.trim() ?? "";
  const smtpAppPassword = env.SMTP_APP_PASSWORD?.trim() ?? "";
  const appBaseUrl = normalizeAppBaseUrl(env.APP_BASE_URL);

  if (!smtpUser || !smtpAppPassword || !appBaseUrl) {
    return null;
  }

  const smtpHost = env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const rawPort = env.SMTP_PORT?.trim() || "465";
  const smtpPort = Number(rawPort);
  if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
    return null;
  }

  return {
    smtpUser,
    smtpAppPassword,
    smtpHost,
    smtpPort,
    appBaseUrl,
  };
}

export function isPasswordResetConfigured(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return getPasswordResetConfig(env) !== null;
}

/**
 * Builds the reset URL strictly from APP_BASE_URL (never request Host).
 */
export function buildPasswordResetUrl(
  appBaseUrl: string,
  rawToken: string,
  lang?: AuthLang,
): string {
  const url = new URL("/reinitialiser-mot-de-passe", `${appBaseUrl}/`);
  url.searchParams.set("token", rawToken);
  if (lang && lang !== "fr") {
    url.searchParams.set("lang", lang);
  }
  return url.toString();
}
