import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthSplitShell } from "@/components/auth/auth-split-shell";
import { getAuthPageShellData } from "@/components/auth/auth-shell-server";
import { validateResetTokenStatus } from "@/modules/password-reset/service";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata: Metadata = {
  title: "Réinitialiser le mot de passe",
  referrer: "no-referrer",
};
export const dynamic = "force-dynamic";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const sp = await searchParams;
  const rawToken = typeof sp.token === "string" ? sp.token : "";

  const [{ localizedAuthDesign, deliveryPartnersConfig, branding }, tokenStatus] =
    await Promise.all([
      getAuthPageShellData(),
      validateResetTokenStatus(rawToken),
    ]);

  return (
    <AuthSplitShell
      pageType="login"
      authDesign={localizedAuthDesign}
      deliveryPartnersConfig={deliveryPartnersConfig}
      branding={branding}
    >
      <div className="animate-fade-up w-full">
        <Suspense>
          <ResetPasswordForm
            authDesign={localizedAuthDesign}
            token={rawToken}
            initialValid={tokenStatus.status === "valid"}
            requiresStrongPassword={
              tokenStatus.status === "valid" ? tokenStatus.requiresStrongPassword : false
            }
          />
        </Suspense>
      </div>
    </AuthSplitShell>
  );
}
