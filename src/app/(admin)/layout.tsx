import { requireSession } from "@/lib/rbac";
import { countUnread } from "@/modules/notifications/queries";
import { AppShell } from "@/components/layout/app-shell";
import { PresenceHeartbeat } from "@/components/presence/presence-heartbeat";
import { resolveBrandingContext } from "@/modules/branding/service";
import { getServerLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionaries";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireSession(["SUPER_ADMIN", "ADMIN"]);
  const [unreadCount, branding, locale] = await Promise.all([
    countUnread(user.id),
    resolveBrandingContext({ scope: "admin" }),
    getServerLocale(),
  ]);
  const dict = getDictionary(locale);

  return (
    <AppShell
      scope="admin"
      isSuperAdmin={user.role === "SUPER_ADMIN"}
      unreadCount={unreadCount}
      branding={branding}
      user={{
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role === "SUPER_ADMIN" ? dict.nav.roleSuperAdmin : dict.nav.roleAdminOps,
      }}
    >
      <PresenceHeartbeat />
      {children}
    </AppShell>
  );
}
