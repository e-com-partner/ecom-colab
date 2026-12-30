import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  HelpCircle,
  Package,
  Truck,
  UserPlus,
} from "lucide-react";
import { DynamicBrandLogo } from "@/components/brand/dynamic-brand-logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getAuthPagesDesign, getPlatformBranding } from "@/modules/branding/service";
import type { ResolvedBranding } from "@/modules/branding/defaults";
import { PARTNER_LANDING_CONTENT, buildRegisterHref } from "./content";

export const metadata: Metadata = {
  title: PARTNER_LANDING_CONTENT.title,
};

const STEP_ICONS = [UserPlus, Package, Truck] as const;

interface DevenirPartenairePageProps {
  searchParams: Promise<{ ref?: string | string[] }>;
}

export default async function DevenirPartenairePage({
  searchParams,
}: DevenirPartenairePageProps) {
  const resolvedSearchParams = await searchParams;
  const registerHref = buildRegisterHref(resolvedSearchParams.ref);

  const [platformBranding, authDesign] = await Promise.all([
    getPlatformBranding().catch(() => null),
    getAuthPagesDesign().catch(() => null),
  ]);

  const resolvedBranding: ResolvedBranding | null = platformBranding
    ? {
        name: platformBranding.platformName,
        tagline: platformBranding.platformTagline,
        logoLight: platformBranding.logoLightUrl,
        logoDark: platformBranding.logoDarkUrl,
        logoMark: platformBranding.logoMarkUrl,
        faviconUrl: platformBranding.faviconUrl || "/brand/app-icon.svg",
        primaryColor: authDesign?.colors.primaryColor || "#10B981",
        accentColor: authDesign?.colors.accentColor || "#A3E635",
        sidebarBg: "#0B1220",
        borderRadius: "10px",
        isPartner: false,
        isCustom: false,
      }
    : null;

  const buttonBg = authDesign?.colors?.buttonBg || "#10B981";
  const buttonText = authDesign?.colors?.buttonText || "#FFFFFF";

  return (
    <div
      dir="rtl"
      lang="ar"
      className="min-h-screen bg-background text-foreground antialiased selection:bg-primary/20 selection:text-primary"
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div dir="ltr" className="shrink-0">
            <DynamicBrandLogo
              variant="horizontal"
              theme="auto"
              showTagline={false}
              branding={resolvedBranding}
              customLogoUrl={authDesign?.branding?.logoLightUrl || null}
            />
          </div>

          <Button
            asChild
            size="sm"
            className="h-9 rounded-lg px-4 font-semibold shadow-soft transition-opacity hover:opacity-95"
            style={{ backgroundColor: buttonBg, color: buttonText }}
          >
            <Link href={registerHref}>
              <span>{PARTNER_LANDING_CONTENT.ctaButton}</span>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto flex max-w-4xl flex-col gap-10 px-4 py-7 sm:gap-12 sm:px-6 sm:py-12">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-lift sm:p-10">
          <div
            className="pointer-events-none absolute -top-24 -left-24 h-64 w-64 rounded-full opacity-15 blur-3xl"
            style={{ backgroundColor: buttonBg }}
            aria-hidden="true"
          />

          <div className="relative space-y-5 text-right">
            <h1 className="text-2xl font-bold leading-snug tracking-tight text-foreground sm:text-4xl">
              {PARTNER_LANDING_CONTENT.title}
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              {PARTNER_LANDING_CONTENT.subtitle}
            </p>

            <div className="pt-1">
              <Button
                asChild
                size="lg"
                className="h-12 w-full rounded-xl px-7 text-base font-semibold shadow-soft transition-opacity hover:opacity-95 sm:w-auto"
                style={{ backgroundColor: buttonBg, color: buttonText }}
              >
                <Link href={registerHref}>
                  <span>{PARTNER_LANDING_CONTENT.ctaButton}</span>
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section aria-labelledby="how-it-works-heading" className="space-y-4 sm:space-y-5">
          <h2
            id="how-it-works-heading"
            className="text-xl font-bold tracking-tight text-foreground sm:text-2xl"
          >
            {PARTNER_LANDING_CONTENT.howItWorksTitle}
          </h2>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {PARTNER_LANDING_CONTENT.steps.map((step, index) => {
              const Icon = STEP_ICONS[index] ?? CheckCircle2;
              return (
                <Card
                  key={step.number}
                  className="rounded-xl border-border/90 bg-card shadow-soft"
                >
                  <CardContent className="flex flex-col gap-4 p-5 sm:p-6">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-sm font-bold text-primary">
                        {step.number}
                      </span>
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-foreground sm:text-base">
                      {step.text}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Cash on Delivery */}
        <section aria-labelledby="cod-heading">
          <Card className="rounded-2xl border-primary/20 bg-brand-50/50 shadow-soft dark:bg-emerald-950/20">
            <CardContent className="space-y-4 p-6 sm:p-8">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                  <Banknote className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2
                  id="cod-heading"
                  className="text-xl font-bold tracking-tight text-foreground sm:text-2xl"
                >
                  {PARTNER_LANDING_CONTENT.codTitle}
                </h2>
              </div>

              <ul className="space-y-3">
                {PARTNER_LANDING_CONTENT.codPoints.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-2.5 text-sm leading-relaxed text-foreground sm:text-base"
                  >
                    <CheckCircle2
                      className="mt-1 h-4 w-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>

        {/* FAQ */}
        <section aria-labelledby="faq-heading" className="space-y-4 sm:space-y-5">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2
              id="faq-heading"
              className="text-xl font-bold tracking-tight text-foreground sm:text-2xl"
            >
              {PARTNER_LANDING_CONTENT.faqTitle}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {PARTNER_LANDING_CONTENT.faqs.map((faq) => (
              <Card
                key={faq.question}
                className="rounded-xl border-border/90 bg-card shadow-soft"
              >
                <CardContent className="space-y-2 p-5 sm:p-6">
                  <h3 className="text-base font-semibold leading-snug text-foreground">
                    {faq.question}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {faq.answer}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section className="rounded-2xl bg-sidebar p-6 text-sidebar-foreground shadow-lift sm:p-10">
          <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
              {PARTNER_LANDING_CONTENT.finalTitle}
            </h2>

            <Button
              asChild
              size="lg"
              className="h-12 w-full rounded-xl px-7 text-base font-semibold shadow-soft transition-opacity hover:opacity-95 sm:w-auto"
              style={{ backgroundColor: buttonBg, color: buttonText }}
            >
              <Link href={registerHref}>
                <span>{PARTNER_LANDING_CONTENT.ctaButton}</span>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </section>
      </main>
    </div>
  );
}
