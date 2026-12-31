import type { Metadata } from "next";
import { requireSession } from "@/lib/rbac";
import { getSystemHealth } from "@/modules/system/health";
import { getServerLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TelegramSettings } from "./telegram-settings";

export const metadata: Metadata = { title: "État du système" };
export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<"fr" | "en" | "ar", Record<string, string>> = {
  fr: {
    operational: "Opérationnel",
    warning: "Attention",
    error: "Erreur",
    not_configured: "Non configuré",
  },
  en: {
    operational: "Operational",
    warning: "Warning",
    error: "Error",
    not_configured: "Not configured",
  },
  ar: {
    operational: "يعمل بشكل طبيعي",
    warning: "تنبيه",
    error: "خطأ",
    not_configured: "غير مهيأ",
  },
};

const STATUS_VARIANT = {
  operational: "success",
  warning: "warning",
  error: "destructive",
  not_configured: "secondary",
} as const;

export default async function SystemHealthPage() {
  const [session, locale] = await Promise.all([
    requireSession(["SUPER_ADMIN", "ADMIN"]),
    getServerLocale(),
  ]);
  const dict = getDictionary(locale);
  const checks = await getSystemHealth(locale);
  const labels = STATUS_LABEL[locale] ?? STATUS_LABEL.fr;

  return (
    <div className="space-y-6">
      <PageHeader
        title={dict.nav.systemStatus}
        description={dict.settingsHub.systemStatusDesc}
      />

      <div className="grid gap-3 sm:grid-cols-2">
        {checks.map((c) => (
          <Card key={c.key}>
            <CardContent className="flex items-start justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="text-sm font-medium">{c.label}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{c.detail}</p>
              </div>
              <Badge
                variant={STATUS_VARIANT[c.status]}
                className="shrink-0"
              >
                {labels[c.status] ?? c.status}
              </Badge>
            </CardContent>
          </Card>
        ))}
      </div>

      {session.role === "SUPER_ADMIN" && <TelegramSettings />}
    </div>
  );
}
