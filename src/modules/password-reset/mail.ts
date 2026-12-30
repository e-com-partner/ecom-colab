import nodemailer from "nodemailer";
import type { AuthLang } from "@/components/auth/auth-i18n";
import type { PasswordResetConfig } from "./config";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export type PasswordResetEmailContent = {
  subject: string;
  text: string;
  html: string;
};

export function buildPasswordResetEmail(params: {
  lang: AuthLang;
  resetUrl: string;
  firstName?: string | null;
}): PasswordResetEmailContent {
  const safeName = params.firstName?.trim() || "";
  const safeUrlHtml = escapeHtml(params.resetUrl);
  const safeNameHtml = escapeHtml(safeName);

  if (params.lang === "ar") {
    const greeting = safeName ? `مرحباً ${safeName}،` : "مرحباً،";
    const greetingHtml = safeNameHtml ? `مرحباً ${safeNameHtml}،` : "مرحباً،";
    const subject = "إعادة تعيين كلمة المرور — EcomPartner";
    const text = [
      greeting,
      "",
      "تلقينا طلباً لإعادة تعيين كلمة المرور الخاصة بحسابك في EcomPartner.",
      "اضغط على الرابط التالي لتعيين كلمة مرور جديدة:",
      params.resetUrl,
      "",
      "هذا الرابط صالح لمدة ساعة واحدة ويمكن استخدامه مرة واحدة فقط.",
      "إذا لم تطلب إعادة تعيين كلمة المرور، يمكنك تجاهل هذا البريد الإلكتروني بأمان.",
    ].join("\n");

    const html = `<!doctype html>
<html lang="ar" dir="rtl">
<body style="margin:0;padding:24px;background:#f8fafc;font-family:Segoe UI,Tahoma,Arial,sans-serif;color:#0f172a;direction:rtl;text-align:right;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:32px;">
    <p style="margin:0 0 16px;font-size:15px;">${greetingHtml}</p>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">
      تلقينا طلباً لإعادة تعيين كلمة المرور الخاصة بحسابك في <strong>EcomPartner</strong>.
    </p>
    <p style="margin:24px 0;">
      <a href="${safeUrlHtml}" style="display:inline-block;background:#10b981;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 24px;border-radius:10px;font-size:15px;">
        إعادة تعيين كلمة المرور
      </a>
    </p>
    <p style="margin:0 0 12px;font-size:13px;color:#475569;line-height:1.6;">
      هذا الرابط صالح لمدة <strong>ساعة واحدة</strong> ويمكن استخدامه <strong>مرة واحدة فقط</strong>.
    </p>
    <p style="margin:0 0 16px;font-size:13px;color:#475569;line-height:1.6;">
      إذا لم تطلب إعادة تعيين كلمة المرور، يمكنك تجاهل هذا البريد الإلكتروني بأمان.
    </p>
    <p style="margin:16px 0 0;font-size:12px;color:#64748b;word-break:break-all;direction:ltr;text-align:left;">
      ${safeUrlHtml}
    </p>
  </div>
</body>
</html>`;
    return { subject, text, html };
  }

  if (params.lang === "en") {
    const greeting = safeName ? `Hello ${safeName},` : "Hello,";
    const greetingHtml = safeNameHtml ? `Hello ${safeNameHtml},` : "Hello,";
    const subject = "Reset your password — EcomPartner";
    const text = [
      greeting,
      "",
      "We received a request to reset the password for your EcomPartner account.",
      "Open the link below to set a new password:",
      params.resetUrl,
      "",
      "This link is valid for 1 hour and can only be used once.",
      "If you did not request this, you can safely ignore this email.",
    ].join("\n");

    const html = `<!doctype html>
<html lang="en" dir="ltr">
<body style="margin:0;padding:24px;background:#f8fafc;font-family:Segoe UI,Roboto,Arial,sans-serif;color:#0f172a;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:32px;">
    <p style="margin:0 0 16px;font-size:15px;">${greetingHtml}</p>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">
      We received a request to reset the password for your <strong>EcomPartner</strong> account.
    </p>
    <p style="margin:24px 0;">
      <a href="${safeUrlHtml}" style="display:inline-block;background:#10b981;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 24px;border-radius:10px;font-size:15px;">
        Reset my password
      </a>
    </p>
    <p style="margin:0 0 12px;font-size:13px;color:#475569;line-height:1.6;">
      This link is valid for <strong>1 hour</strong> and can only be used <strong>once</strong>.
    </p>
    <p style="margin:0 0 16px;font-size:13px;color:#475569;line-height:1.6;">
      If you did not request this, you can safely ignore this email.
    </p>
    <p style="margin:16px 0 0;font-size:12px;color:#64748b;word-break:break-all;">
      ${safeUrlHtml}
    </p>
  </div>
</body>
</html>`;
    return { subject, text, html };
  }

  // Default: French
  const greeting = safeName ? `Bonjour ${safeName},` : "Bonjour,";
  const greetingHtml = safeNameHtml ? `Bonjour ${safeNameHtml},` : "Bonjour,";
  const subject = "Réinitialisation de votre mot de passe — EcomPartner";
  const text = [
    greeting,
    "",
    "Nous avons reçu une demande de réinitialisation du mot de passe de votre compte EcomPartner.",
    "Ouvrez le lien ci-dessous pour définir un nouveau mot de passe :",
    params.resetUrl,
    "",
    "Ce lien est valable pendant 1 heure et utilisable une seule fois.",
    "Si vous n'êtes pas à l'origine de cette demande, vous pouvez ignorer cet e-mail.",
  ].join("\n");

  const html = `<!doctype html>
<html lang="fr" dir="ltr">
<body style="margin:0;padding:24px;background:#f8fafc;font-family:Segoe UI,Roboto,Arial,sans-serif;color:#0f172a;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:32px;">
    <p style="margin:0 0 16px;font-size:15px;">${greetingHtml}</p>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">
      Nous avons reçu une demande de réinitialisation du mot de passe de votre compte <strong>EcomPartner</strong>.
    </p>
    <p style="margin:24px 0;">
      <a href="${safeUrlHtml}" style="display:inline-block;background:#10b981;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 24px;border-radius:10px;font-size:15px;">
        Réinitialiser mon mot de passe
      </a>
    </p>
    <p style="margin:0 0 12px;font-size:13px;color:#475569;line-height:1.6;">
      Ce lien est valable pendant <strong>1 heure</strong> et utilisable <strong>une seule fois</strong>.
    </p>
    <p style="margin:0 0 16px;font-size:13px;color:#475569;line-height:1.6;">
      Si vous n'êtes pas à l'origine de cette demande, vous pouvez ignorer cet e-mail.
    </p>
    <p style="margin:16px 0 0;font-size:12px;color:#64748b;word-break:break-all;">
      ${safeUrlHtml}
    </p>
  </div>
</body>
</html>`;
  return { subject, text, html };
}

export async function sendPasswordResetEmail(params: {
  config: PasswordResetConfig;
  to: string;
  firstName?: string | null;
  lang: AuthLang;
  resetUrl: string;
}): Promise<void> {
  const { subject, text, html } = buildPasswordResetEmail({
    lang: params.lang,
    resetUrl: params.resetUrl,
    firstName: params.firstName,
  });

  const transporter = nodemailer.createTransport({
    host: params.config.smtpHost,
    port: params.config.smtpPort,
    secure: params.config.smtpPort === 465,
    auth: {
      user: params.config.smtpUser,
      pass: params.config.smtpAppPassword,
    },
  });

  await transporter.sendMail({
    from: `EcomPartner <${params.config.smtpUser}>`,
    to: params.to,
    subject,
    text,
    html,
  });
}
