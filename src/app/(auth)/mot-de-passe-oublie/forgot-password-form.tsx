"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Mail,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DynamicBrandLogo } from "@/components/brand/dynamic-brand-logo";
import { useAuthLanguage } from "@/components/auth/auth-language-context";
import type { AuthPagesDesign } from "@/modules/branding/defaults";
import { cn } from "@/lib/utils";

interface ForgotPasswordFormProps {
  authDesign?: AuthPagesDesign | null;
  isConfigured: boolean;
}

export function ForgotPasswordForm({
  authDesign,
  isConfigured,
}: ForgotPasswordFormProps) {
  const { lang, t, isRtl } = useAuthLanguage();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [unavailable, setUnavailable] = useState(!isConfigured);
  const [error, setError] = useState<string | null>(null);

  const buttonBg = authDesign?.colors?.buttonBg || "#10B981";
  const buttonText = authDesign?.colors?.buttonText || "#FFFFFF";
  const lightLogoUrl = authDesign?.branding?.logoLightUrl || null;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (unavailable) return;

    setError(null);
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError(t.forgotPassword.invalidEmailError);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed, lang }),
      });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; code?: string }
        | null;

      if (res.status === 503 || data?.code === "UNAVAILABLE") {
        setUnavailable(true);
        setSubmitted(false);
        return;
      }
      if (res.status === 429 || data?.code === "RATE_LIMITED") {
        setError(t.forgotPassword.rateLimitError);
        return;
      }
      if (!res.ok || !data?.ok) {
        setError(
          data?.code === "INVALID_EMAIL"
            ? t.forgotPassword.invalidEmailError
            : t.forgotPassword.genericError,
        );
        return;
      }

      setSubmitted(true);
    } catch {
      setError(t.forgotPassword.genericError);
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
            {t.forgotPassword.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.forgotPassword.subtitle}
          </p>
        </div>
      </div>

      {unavailable ? (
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
                {t.forgotPassword.unavailableTitle}
              </p>
              <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                {t.forgotPassword.unavailableText}
              </p>
            </div>
          </div>

          <Link
            href="/login"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-input bg-background px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            {isRtl ? <ArrowRight className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />}
            {t.forgotPassword.backToLogin}
          </Link>
        </div>
      ) : submitted ? (
        <div className="space-y-6">
          <div className="space-y-4 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            </div>
            <h2 className="text-xl font-bold text-foreground">
              {t.forgotPassword.sentTitle}
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t.forgotPassword.sentText}
            </p>
          </div>

          <Link
            href="/login"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-input bg-background px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            {isRtl ? <ArrowRight className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />}
            {t.forgotPassword.backToLogin}
          </Link>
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

          <div className="space-y-1.5">
            <label
              htmlFor="email"
              className="block text-sm font-medium text-foreground"
            >
              {t.forgotPassword.emailLabel}
            </label>
            <div className="relative">
              <div
                className={cn(
                  "pointer-events-none absolute inset-y-0 flex items-center text-muted-foreground",
                  isRtl ? "right-3" : "left-3",
                )}
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
              </div>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                aria-required="true"
                dir="ltr"
                placeholder={t.forgotPassword.emailPlaceholder}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                }}
                className={cn(
                  "text-left font-sans transition-all",
                  isRtl ? "pr-9 pl-3" : "pl-9 pr-3",
                )}
              />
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
            {loading ? t.forgotPassword.submitting : t.forgotPassword.submitButton}
            {!loading &&
              (isRtl ? <ArrowLeft className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />)}
          </Button>

          <p className="pt-2 text-center text-sm text-muted-foreground">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 font-semibold text-primary underline-offset-4 transition-colors hover:underline hover:text-primary/90"
            >
              {isRtl ? <ArrowRight className="h-3.5 w-3.5" /> : <ArrowLeft className="h-3.5 w-3.5" />}
              {t.forgotPassword.backToLogin}
            </Link>
          </p>
        </form>
      )}
    </div>
  );
}
