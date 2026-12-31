"use server";

import { requireSession } from "@/lib/rbac";
import { getServerLocale } from "@/lib/i18n/server";
import { listAuthorizedUsers } from "@/modules/telegram/service";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { authorizeUserAction, revokeUserAction } from "./system-actions";

const fieldClass =
  "flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const COPY = {
  fr: {
    title: "Intégration Telegram",
    desc: "Seuls les comptes Telegram listés ici peuvent créer des brouillons de produits. L'autorisation repose sur l'identifiant Telegram stable, jamais sur un nom d'utilisateur.",
    setupTitle: "Configuration requise",
    step1: "Renseigner TELEGRAM_BOT_TOKEN et TELEGRAM_WEBHOOK_SECRET.",
    step2Prefix: "Pointer le webhook Telegram sur ",
    step2Suffix: " avec le même secret.",
    step3: "Ajouter ci-dessous l'identifiant Telegram (chiffre) de chaque administrateur.",
    tokenNote: "Les jetons ne sont jamais stockés en base ni exposés au navigateur.",
    emptyTitle: "Aucun compte Telegram autorisé",
    emptyDesc: "Ajoutez un identifiant pour activer l'ingestion de produits.",
    userPrefix: "Utilisateur",
    authorizedOn: "autorisé le",
    authorizedBadge: "Autorisé",
    revokedBadge: "Révoqué",
    revoke: "Révoquer",
    reauthorize: "Réautoriser",
    revokeConfirm: (name: string) => `Révoquer l'accès Telegram de ${name} ?`,
    idLabel: "Identifiant Telegram",
    nameLabel: "Nom (optionnel)",
    submitLabel: "Autoriser ce compte",
    intl: "fr-FR",
  },
  en: {
    title: "Telegram Integration",
    desc: "Only Telegram accounts listed here can create product drafts. Authorization uses the stable numeric Telegram user ID, never the username.",
    setupTitle: "Required setup",
    step1: "Configure TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET.",
    step2Prefix: "Point the Telegram webhook to ",
    step2Suffix: " using the same secret.",
    step3: "Add the numeric Telegram ID of each authorized administrator below.",
    tokenNote: "Tokens are never stored in the database or exposed to the browser.",
    emptyTitle: "No authorized Telegram account",
    emptyDesc: "Add a Telegram user ID below to enable product ingestion.",
    userPrefix: "User",
    authorizedOn: "authorized on",
    authorizedBadge: "Authorized",
    revokedBadge: "Revoked",
    revoke: "Revoke",
    reauthorize: "Reauthorize",
    revokeConfirm: (name: string) => `Revoke Telegram access for ${name}?`,
    idLabel: "Telegram ID",
    nameLabel: "Name (optional)",
    submitLabel: "Authorize account",
    intl: "en-US",
  },
  ar: {
    title: "تكامل تيليجرام (Telegram)",
    desc: "يمكن فقط لحسابات تيليجرام المدرجة هنا إنشاء مسودات منتجات. يعتمد التفويض على المعرف الرقمي الثابت، وليس اسم المستخدم.",
    setupTitle: "الإعدادات المطلوبة",
    step1: "تعيين متغيرات TELEGRAM_BOT_TOKEN و TELEGRAM_WEBHOOK_SECRET.",
    step2Prefix: "توجيه رابط Webhook الخاص بتيليجرام إلى ",
    step2Suffix: " بنفس المفتاح السري.",
    step3: "إضافة المعرف الرقمي في تيليجرام لكل مدير مصرح له أدناه.",
    tokenNote: "لا يتم تخزين الرموز السرية في قاعدة البيانات أو كشفها للمتصفح.",
    emptyTitle: "لا يوجد حساب تيليجرام مصرح به",
    emptyDesc: "أضف معرفاً أدناه لتفعيل استيراد المنتجات.",
    userPrefix: "مستخدم",
    authorizedOn: "مصرح منذ",
    authorizedBadge: "مصرح",
    revokedBadge: "مسحوب",
    revoke: "إلغاء التصريح",
    reauthorize: "إعادة التصريح",
    revokeConfirm: (name: string) => `إلغاء وصول تيليجرام للحساب ${name}؟`,
    idLabel: "معرف تيليجرام",
    nameLabel: "الاسم (اختياري)",
    submitLabel: "تصريح هذا الحساب",
    intl: "ar-TN",
  },
} as const;

export async function TelegramSettings() {
  // Managing who may import products is a security decision -> SUPER_ADMIN.
  await requireSession(["SUPER_ADMIN"]);
  const [users, locale] = await Promise.all([
    listAuthorizedUsers(),
    getServerLocale(),
  ]);
  const c = COPY[locale] ?? COPY.fr;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{c.title}</CardTitle>
        <CardDescription>{c.desc}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
          <p className="font-medium text-foreground">{c.setupTitle}</p>
          <ol className="mt-1 list-decimal space-y-0.5 ps-4">
            <li>{c.step1}</li>
            <li>
              {c.step2Prefix}
              <code className="font-mono" dir="ltr">/api/telegram/webhook</code>
              {c.step2Suffix}
            </li>
            <li>{c.step3}</li>
          </ol>
          <p className="mt-2">{c.tokenNote}</p>
        </div>

        {users.length === 0 ? (
          <EmptyState title={c.emptyTitle} description={c.emptyDesc} />
        ) : (
          <ul className="divide-y rounded-lg border">
            {users.map((u) => (
              <li
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3"
              >
                <div>
                  <p className="text-sm font-medium">
                    {u.displayName ?? `${c.userPrefix} ${u.telegramUserId}`}
                  </p>
                  <p className="font-mono text-xs text-muted-foreground">
                    ID {u.telegramUserId} · {c.authorizedOn}{" "}
                    {u.authorizedAt.toLocaleDateString(c.intl)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={u.status === "ACTIVE" ? "success" : "secondary"}>
                    {u.status === "ACTIVE" ? c.authorizedBadge : c.revokedBadge}
                  </Badge>
                  {u.status === "ACTIVE" ? (
                    <form action={revokeUserAction}>
                      <input type="hidden" name="telegramUserId" value={u.telegramUserId} />
                      <ConfirmSubmit
                        variant="ghost"
                        size="sm"
                        className="text-destructive"
                        confirmMessage={c.revokeConfirm(u.displayName ?? u.telegramUserId)}
                      >
                        {c.revoke}
                      </ConfirmSubmit>
                    </form>
                  ) : (
                    <form action={authorizeUserAction}>
                      <input type="hidden" name="telegramUserId" value={u.telegramUserId} />
                      <input type="hidden" name="displayName" value={u.displayName ?? ""} />
                      <Button type="submit" variant="outline" size="sm">
                        {c.reauthorize}
                      </Button>
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        <form action={authorizeUserAction} className="space-y-3 rounded-lg border bg-muted/20 p-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium" htmlFor="tg-id">
                {c.idLabel}
              </label>
              <input
                id="tg-id"
                name="telegramUserId"
                required
                inputMode="numeric"
                pattern="-?\d{1,20}"
                placeholder="123456789"
                className={fieldClass}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium" htmlFor="tg-name">
                {c.nameLabel}
              </label>
              <input
                id="tg-name"
                name="displayName"
                maxLength={80}
                className={fieldClass}
              />
            </div>
          </div>
          <Button type="submit" size="sm">
            {c.submitLabel}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
