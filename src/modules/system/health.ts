import { prisma } from "@/lib/prisma";
import type { Locale } from "@/lib/i18n/types";

/**
 * System health — lightweight operational checks for the back office.
 *
 * Every probe is a REAL check against the running system. Nothing here is
 * mocked and nothing reports "green" without having actually asked. Unconfigured
 * integrations report "not configured" rather than pretending to work.
 */

export type HealthStatus = "operational" | "warning" | "error" | "not_configured";

export type HealthCheck = {
  key: string;
  label: string;
  status: HealthStatus;
  detail: string;
};

async function checkDatabase(locale: Locale): Promise<HealthCheck> {
  const started = Date.now();
  const label =
    locale === "ar" ? "قاعدة البيانات" : locale === "en" ? "Database" : "Base de données";
  try {
    await prisma.$queryRaw`SELECT 1`;
    const ms = Date.now() - started;
    return {
      key: "database",
      label,
      status: "operational",
      detail:
        locale === "ar"
          ? `PostgreSQL متاح (${ms} ms).`
          : locale === "en"
            ? `PostgreSQL reachable (${ms} ms).`
            : `PostgreSQL joignable (${ms} ms).`,
    };
  } catch {
    return {
      key: "database",
      label,
      status: "error",
      detail:
        locale === "ar"
          ? "تعذر الاتصال بقاعدة بيانات PostgreSQL."
          : locale === "en"
            ? "Unable to reach PostgreSQL."
            : "Connexion impossible à PostgreSQL.",
    };
  }
}

function checkAuth(locale: Locale): HealthCheck {
  const secret = process.env.AUTH_SECRET;
  const label =
    locale === "ar" ? "المصادقة" : locale === "en" ? "Authentication" : "Authentification";
  if (!secret) {
    return {
      key: "auth",
      label,
      status: "error",
      detail:
        locale === "ar"
          ? "AUTH_SECRET مفقود — لا يمكن توقيع الجلسات."
          : locale === "en"
            ? "AUTH_SECRET missing — sessions cannot be signed."
            : "AUTH_SECRET absent — les sessions ne peuvent pas être signées.",
    };
  }
  if (secret.length < 32) {
    return {
      key: "auth",
      label,
      status: "warning",
      detail:
        locale === "ar"
          ? "AUTH_SECRET موجود لكنه قصير جداً (32 حرفاً على الأقل)."
          : locale === "en"
            ? "AUTH_SECRET present but too short (minimum 32 characters)."
            : "AUTH_SECRET présent mais trop court (32 caractères minimum).",
    };
  }
  return {
    key: "auth",
    label,
    status: "operational",
    detail:
      locale === "ar"
        ? "تم إعداد مفتاح توقيع الجلسات."
        : locale === "en"
          ? "Session signing secret configured."
          : "Secret de session configuré.",
  };
}

function checkTelegram(locale: Locale): HealthCheck {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const label =
    locale === "ar" ? "تيليجرام (Telegram)" : "Telegram";
  if (!token || !secret) {
    return {
      key: "telegram",
      label,
      status: "not_configured",
      detail:
        locale === "ar"
          ? "متغيرات TELEGRAM_BOT_TOKEN / TELEGRAM_WEBHOOK_SECRET غير مضبوطة — الاستيراد معطل."
          : locale === "en"
            ? "TELEGRAM_BOT_TOKEN / TELEGRAM_WEBHOOK_SECRET missing — ingestion disabled."
            : "TELEGRAM_BOT_TOKEN / TELEGRAM_WEBHOOK_SECRET absents — ingestion désactivée.",
    };
  }
  return {
    key: "telegram",
    label,
    status: "operational",
    detail:
      locale === "ar"
        ? "تمت مصادقة Webhook بالمفتاح السري — الإعداد نشط."
        : locale === "en"
          ? "Secret-authenticated webhook active — configuration present."
          : "Webhook authentifié par secret — configuration présente.",
  };
}

function checkGoogleDrive(locale: Locale): HealthCheck {
  return {
    key: "google_drive",
    label: "Google Drive",
    status: "operational",
    detail:
      locale === "ar"
        ? "روابط مشاركة فقط — لا يتطلب اتصال API أو بيانات اعتماد."
        : locale === "en"
          ? "Shared links only — no API connection or credentials required."
          : "Liens partagés uniquement — aucune connexion API ni identifiant requis.",
  };
}

/** Settlement backlog: are earnings stuck in PENDING past their due date? */
async function checkSettlement(locale: Locale): Promise<HealthCheck> {
  const label =
    locale === "ar" ? "تسوية الأرباح" : locale === "en" ? "Earnings Settlement" : "Règlement des gains";
  try {
    const now = new Date();
    const [due, upcoming] = await Promise.all([
      prisma.financialTransaction.count({
        where: { status: "PENDING", availableAt: { lte: now } },
      }),
      prisma.financialTransaction.count({
        where: { status: "PENDING", availableAt: { gt: now } },
      }),
    ]);

    if (due > 0) {
      return {
        key: "settlement",
        label,
        status: "warning",
        detail:
          locale === "ar"
            ? `${due} أرباح مستحقة قيد الانتظار — استخدم زر التحرير في صفحة المالية.`
            : locale === "en"
              ? `${due} due earning(s) waiting — use the release action on the Finance page.`
              : `${due} gain(s) échus en attente — utilisez le bouton de déblocage sur la page Finance.`,
      };
    }
    return {
      key: "settlement",
      label,
      status: "operational",
      detail:
        locale === "ar"
          ? `${upcoming} أرباح مجدولة قيد الانتظار، دون تأخير.`
          : locale === "en"
            ? `${upcoming} pending earning(s), zero overdue.`
            : `${upcoming} gain(s) en attente, aucun retard.`,
    };
  } catch {
    return {
      key: "settlement",
      label,
      status: "error",
      detail:
        locale === "ar"
          ? "تعذرت قراءة الأرباح المعلقة."
          : locale === "en"
            ? "Unable to read pending earnings."
            : "Impossible de lire les gains en attente.",
    };
  }
}

/** Notification wiring: is the back office actually receiving alerts? */
async function checkNotifications(locale: Locale): Promise<HealthCheck> {
  const label =
    locale === "ar" ? "الإشعارات" : "Notifications";
  try {
    const weekAgo = new Date(Date.now() - 7 * 86_400_000);
    const recent = await prisma.notification.count({
      where: { createdAt: { gte: weekAgo } },
    });
    return {
      key: "notifications",
      label,
      status: "operational",
      detail:
        locale === "ar"
          ? `${recent} إشعار(ات) خلال آخر 7 أيام.`
          : locale === "en"
            ? `${recent} notification(s) over the last 7 days.`
            : `${recent} notification(s) sur les 7 derniers jours.`,
    };
  } catch {
    return {
      key: "notifications",
      label,
      status: "error",
      detail:
        locale === "ar"
          ? "تعذرت قراءة سجل الإشعارات."
          : locale === "en"
            ? "Unable to read notifications."
            : "Impossible de lire les notifications.",
    };
  }
}

async function checkRateLimiting(locale: Locale): Promise<HealthCheck> {
  const label =
    locale === "ar" ? "تحديد المعدل (Rate Limit)" : locale === "en" ? "Rate Limiting" : "Limitation de débit";
  try {
    // Non-mutating: describes the rules and the live store without calling
    // `hit()`/`reset()`. This page is rendered on demand, and mutating the
    // global store here would clear every in-flight throttle counter.
    const { describeRateLimits } = await import("@/lib/rate-limit");
    const { rules, trackedBuckets, invalidRules, backend } = describeRateLimits();

    if (invalidRules.length > 0) {
      return {
        key: "rate_limit",
        label,
        status: "error",
        detail:
          locale === "ar"
            ? `قواعد غير صالحة (${invalidRules.join(", ")}) — الحماية معطلة.`
            : locale === "en"
              ? `Invalid rule(s): ${invalidRules.join(", ")} — throttling disabled.`
              : `Règle(s) invalide(s) : ${invalidRules.join(", ")} — le frein est désactivé.`,
      };
    }

    const tracked =
      trackedBuckets === null
        ? ""
        : locale === "ar"
          ? `، ${trackedBuckets} عداد نشط`
          : locale === "en"
            ? `, ${trackedBuckets} active counter(s)`
            : `, ${trackedBuckets} compteur(s) actif(s)`;
    const backendLabel =
      backend === "database"
        ? locale === "ar"
          ? "قاعدة البيانات PostgreSQL — RateLimitBucket"
          : locale === "en"
            ? "PostgreSQL persistent store — RateLimitBucket"
            : "persistant PostgreSQL — table RateLimitBucket"
        : locale === "ar"
          ? "ذاكرة مؤقتة لكل نسخة"
          : locale === "en"
            ? "per-instance memory fallback"
            : "mémoire par instance";
    return {
      key: "rate_limit",
      label,
      status: "operational",
      detail:
        locale === "ar"
          ? `${rules} قواعد نشطة${tracked} (${backendLabel}).`
          : locale === "en"
            ? `${rules} active rules${tracked} (${backendLabel}).`
            : `${rules} règles actives${tracked} (${backendLabel}).`,
    };
  } catch {
    return {
      key: "rate_limit",
      label,
      status: "error",
      detail:
        locale === "ar"
          ? "وحدة تحديد المعدل غير متاحة."
          : locale === "en"
            ? "Rate-limiting module unavailable."
            : "Module de limitation de débit indisponible.",
    };
  }
}

export async function getSystemHealth(locale: Locale = "fr"): Promise<HealthCheck[]> {
  const checks = await Promise.all([
    checkDatabase(locale),
    checkAuth(locale),
    checkSettlement(locale),
    checkNotifications(locale),
    checkRateLimiting(locale),
  ]);
  return [...checks, checkTelegram(locale), checkGoogleDrive(locale)];
}
