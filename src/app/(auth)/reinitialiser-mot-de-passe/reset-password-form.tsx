"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DynamicBrandLogo } from "@/components/brand/dynamic-brand-logo";
import { useAuthLanguage } from "@/components/auth/auth-language-context";
import type { AuthPagesDesign } from "@/modules/branding/defaults";
import { cn } from "@/lib/utils";

interface ResetPasswordFormProps {
  authDesign?: AuthPagesDesign | null;
  token: string;
  initialValid: boolean;
  requiresStrongPassword: boolean;
}

export function ResetPasswordForm({
  authDesign,
  token,
  initialValid,
  requiresStrongPassword,
}: ResetPasswordFormProps) {
  const { t, isRtl } = useAuthLanguage();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tokenInvalid, setTokenInvalid] = useState(!initialValid || !token.trim());
  const [strongRequired, setStrongRequired] = useState(requiresStrongPassword);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const buttonBg = authDesign?.colors?.buttonBg || "#10B981";
  const buttonText = authDesign?.colors?.buttonText || "#FFFFFF";
  const lightLogoUrl = authDesign?.branding?.logoLightUrl || null;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 8) {
      setError(t.resetPassword.tooShortError);
      return;
    }
    if (newPassword.length > 128) {
      setError(t.resetPassword.tooLongError);
      return;
    }
    if (
      strongRequired &&
      (!/[A-Z]/.test(newPassword) ||
        !/[a-z]/.test(newPassword) ||
        !/[0-9]/.test(newPassword))
    ) {
      setError(t.resetPassword.strongRuleError);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t.resetPassword.mismatchError);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          newPassword,
          confirmPassword,
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | {
            ok?: boolean;
            code?: string;
            validationCode?: string;
            requiresStrongPassword?: boolean;
          }
        | null;

      if (res.status === 429 || data?.code === "RATE_LIMITED") {
        setError(t.resetPassword.rateLimitError);
        return;
      }

      if (data?.ok) {
        setSuccess(true);
        return;
      }

      if (data?.code === "INVALID_OR_EXPIRED_TOKEN") {
        setTokenInvalid(true);
        return;
      }
      if (data?.code === "PASSWORD_MISMATCH") {
        setError(t.resetPassword.mismatchError);
        return;
      }
      if (data?.code === "WEAK_PASSWORD") {
        if (data.requiresStrongPassword) {
          setStrongRequired(true);
        }
        if (data.validationCode === "TOO_SHORT") {
          setError(t.resetPassword.tooShortError);
        } else if (data.validationCode === "TOO_LONG") {
          setError(t.resetPassword.tooLongError);
        } else {
          setError(t.resetPassword.strongRuleError);
        }
        return;
      }

      setError(t.resetPassword.genericError);
    } catch {
      setError(t.resetPassword.genericError);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      className={cn(
        "w-full rounded-2xl border border-border bg-card p-6 sm:p-8 text-card-foreground shadow-lift transition-all",
        isRtl ? "text-right" : "text-left",
      )}
    >
      {/* Brand Header */}
      <div className="mb-8 space-y-3">
        <div dir="ltr" className="hidden lg:inline-flex">
          <DynamicBrandLogo
            variant="horizontal"
            theme="auto"
            showTagline={true}
            customLogoUrl={lightLogoUrl}
          />
        </div>
        <div className="pt-0 lg:pt-2">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {t.resetPassword.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.resetPassword.subtitle}
          </p>
        </div>
      </div>

      {success ? (
        <div className="space-y-6">
          <div className="space-y-4 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            </div>
            <h2 className="text-xl font-bold text-foreground">
              {t.resetPassword.successTitle}
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t.resetPassword.successText}
            </p>
          </div>

          <Link
            href="/login"
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold shadow-soft transition-all duration-200 hover:opacity-95"
            style={{
              backgroundColor: buttonBg,
              color: buttonText,
            }}
          >
            {t.resetPassword.signInButton}
            {isRtl ? <ArrowLeft className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
          </Link>
        </div>
      ) : tokenInvalid ? (
        <div className="space-y-6">
          <div
            className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-700 dark:text-amber-300"
            role="alert"
          >
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold text-foreground">
                {t.resetPassword.invalidTitle}
              </p>
              <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                {t.resetPassword.invalidText}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <Link
              href="/mot-de-passe-oublie"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold shadow-soft transition-all duration-200 hover:opacity-95"
              style={{
                backgroundColor: buttonBg,
                color: buttonText,
              }}
            >
              {t.resetPassword.requestNewLink}
              {isRtl ? <ArrowLeft className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
            </Link>

            <Link
              href="/login"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-input bg-background px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              {isRtl ? <ArrowRight className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />}
              {t.resetPassword.backToLogin}
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          {error && (
            <div
              className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-sm text-destructive"
              role="alert"
              aria-live="assertive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>{error}</p>
            </div>
          )}

          {/* New password */}
          <div className="space-y-1.5">
            <label
              htmlFor="newPassword"
              className="block text-sm font-medium text-foreground"
            >
              {t.resetPassword.newPasswordLabel}
            </label>
            <div className="relative">
              <div
                className={cn(
                  "pointer-events-none absolute inset-y-0 flex items-center text-muted-foreground",
                  isRtl ? "right-3" : "left-3",
                )}
              >
                <Lock className="h-4 w-4" aria-hidden="true" />
              </div>
              <Input
                id="newPassword"
                type={showNewPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                aria-required="true"
                dir="ltr"
                placeholder={t.resetPassword.newPasswordPlaceholder}
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setError(null);
                }}
                className={cn(
                  "text-left font-sans transition-all",
                  isRtl ? "pr-9 pl-10" : "pl-9 pr-10",
                )}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={cn(
                  "absolute top-0 h-full px-3 text-muted-foreground hover:bg-transparent hover:text-foreground",
                  isRtl ? "left-0" : "right-0",
                )}
                onClick={() => setShowNewPassword(!showNewPassword)}
                aria-label={showNewPassword ? t.login.hidePassword : t.login.showPassword}
              >
                {showNewPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {strongRequired ? t.resetPassword.strongHint : t.resetPassword.partnerHint}
            </p>
          </div>

          {/* Confirm password */}
          <div className="space-y-1.5">
            <label
              htmlFor="confirmPassword"
              className="block text-sm font-medium text-foreground"
            >
              {t.resetPassword.confirmPasswordLabel}
            </label>
            <div className="relative">
              <div
                className={cn(
                  "pointer-events-none absolute inset-y-0 flex items-center text-muted-foreground",
                  isRtl ? "right-3" : "left-3",
                )}
              >
                <Lock className="h-4 w-4" aria-hidden="true" />
              </div>
              <Input
                id="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                aria-required="true"
                dir="ltr"
                placeholder={t.resetPassword.confirmPasswordPlaceholder}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setError(null);
                }}
                className={cn(
                  "text-left font-sans transition-all",
                  isRtl ? "pr-9 pl-10" : "pl-9 pr-10",
                )}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={cn(
                  "absolute top-0 h-full px-3 text-muted-foreground hover:bg-transparent hover:text-foreground",
                  isRtl ? "left-0" : "right-0",
                )}
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                aria-label={showConfirmPassword ? t.login.hidePassword : t.login.showPassword}
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </Button>
            </div>
          </div>

          <Button
            type="submit"
            disabled={loading}
            aria-busy={loading}
            className="w-full h-11 gap-2 font-semibold shadow-soft transition-all duration-200 hover:opacity-95 cursor-pointer"
            style={{
              backgroundColor: buttonBg,
              color: buttonText,
            }}
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {loading ? t.resetPassword.submitting : t.resetPassword.submitButton}
            {!loading &&
              (isRtl ? <ArrowLeft className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />)}
          </Button>

          <p className="pt-2 text-center text-sm text-muted-foreground">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 font-semibold text-primary underline-offset-4 transition-colors hover:underline hover:text-primary/90"
            >
              {isRtl ? <ArrowRight className="h-3.5 w-3.5" /> : <ArrowLeft className="h-3.5 w-3.5" />}
              {t.resetPassword.backToLogin}
            </Link>
          </p>
        </form>
      )}
    </div>
  );
}
