import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthSplitShell } from "@/components/auth/auth-split-shell";
import { getAuthPageShellData } from "@/components/auth/auth-shell-server";
import { isPasswordResetConfigured } from "@/modules/password-reset/config";
import { ForgotPasswordForm } from "./forgot-password-form";

export const metadata: Metadata = { title: "Mot de passe oublié" };
export const dynamic = "force-dynamic";

export default async function ForgotPasswordPage() {
  const { localizedAuthDesign, deliveryPartnersConfig, branding } =
    await getAuthPageShellData();
  const isConfigured = isPasswordResetConfigured();

  return (
    <AuthSplitShell
      pageType="login"
      authDesign={localizedAuthDesign}
      deliveryPartnersConfig={deliveryPartnersConfig}
      branding={branding}
    >
      <div className="animate-fade-up w-full">
        <Suspense>
          <ForgotPasswordForm
            authDesign={localizedAuthDesign}
            isConfigured={isConfigured}
          />
        </Suspense>
      </div>
    </AuthSplitShell>
  );
}
