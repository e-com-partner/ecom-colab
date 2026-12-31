import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ExternalLink,
  HelpCircle,
  MessageCircle,
  Play,
  PlayCircle,
} from "lucide-react";
import { requireSession } from "@/lib/rbac";
import { getServerLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  BEGINNER_HELP_VIDEOS,
  HELP_YOUTUBE_CHANNEL_URL,
  WHATSAPP_SUPPORT,
} from "@/modules/support/constants";

export const metadata: Metadata = { title: "Aide & Tutoriels" };
export const dynamic = "force-dynamic";

export default async function PartnerHelpPage() {
  await requireSession(["PARTNER"]);
  const locale = await getServerLocale();
  const dict = getDictionary(locale);
  const h = dict.partnerPortal.help;

  const quickSteps = [
    {
      key: "step1",
      title: h.step1Title,
      desc: h.step1Desc,
      cta: h.step1Cta,
      href: "/catalogue",
    },
    {
      key: "step2",
      title: h.step2Title,
      desc: h.step2Desc,
      cta: h.step2Cta,
      href: "/catalogue",
    },
    {
      key: "step3",
      title: h.step3Title,
      desc: h.step3Desc,
      cta: h.step3Cta,
      href: "/nouvelle-commande",
    },
    {
      key: "step4",
      title: h.step4Title,
      desc: h.step4Desc,
      cta: h.step4Cta,
      href: "/suivi-commandes",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight break-words">
            {h.title}
          </h1>
        </div>
        <p className="text-xs sm:text-sm text-muted-foreground break-words">
          {h.subtitle}
        </p>
      </div>

      {/* Commencer en 4 étapes */}
      <Card data-testid="help-four-steps">
        <CardHeader className="p-4 sm:p-6 pb-3 sm:pb-4">
          <CardTitle className="text-base sm:text-lg leading-snug break-words">
            {h.stepsTitle}
          </CardTitle>
          <CardDescription className="text-xs sm:text-sm break-words">
            {h.stepsSubtitle}
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {quickSteps.map((step) => (
              <div
                key={step.key}
                className="flex min-w-0 flex-col justify-between gap-3 rounded-lg border bg-background/80 p-3.5"
              >
                <div className="min-w-0 space-y-1.5">
                  <h2 className="text-sm font-semibold leading-snug break-words">
                    {step.title}
                  </h2>
                  <p className="text-xs leading-relaxed text-muted-foreground break-words">
                    {step.desc}
                  </p>
                </div>
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className="h-auto min-h-8 w-full justify-between gap-1.5 whitespace-normal px-3 py-1.5 text-start text-xs"
                >
                  <Link href={step.href}>
                    <span className="min-w-0 break-words">{step.cta}</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 shrink-0 rtl:rotate-180"
                      aria-hidden="true"
                    />
                  </Link>
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 6 tutoriels YouTube en arabe tunisien */}
      <section className="space-y-3" aria-labelledby="help-videos-heading">
        <div className="space-y-1">
          <h2
            id="help-videos-heading"
            className="text-lg font-semibold tracking-tight break-words"
          >
            {h.videosTitle}
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground break-words">
            {h.videosSubtitle}
          </p>
        </div>

        <div
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          data-testid="help-video-grid"
        >
          {BEGINNER_HELP_VIDEOS.map((video, idx) => {
            const localizedSub =
              locale === "fr"
                ? video.subtitleFr
                : locale === "en"
                  ? video.subtitleEn
                  : null;
            return (
              <a
                key={video.id}
                href={video.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex min-w-0 flex-col overflow-hidden rounded-lg border bg-card transition-colors hover:border-primary/40 hover:bg-accent/20"
              >
                <div className="relative aspect-video w-full overflow-hidden bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={video.thumbnailUrl}
                    alt={video.titleTunisianAr}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                  />
                  <span className="absolute start-2.5 top-2.5 rounded-full bg-black/75 px-2 py-0.5 text-[11px] font-semibold text-white">
                    {idx + 1} / {BEGINNER_HELP_VIDEOS.length}
                  </span>
                  <span className="absolute inset-0 flex items-center justify-center bg-black/20 transition-colors group-hover:bg-black/30">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg">
                      <Play className="h-5 w-5 fill-current ps-0.5" aria-hidden="true" />
                    </span>
                  </span>
                </div>
                <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 p-4">
                  <div className="min-w-0 space-y-1.5">
                    <p
                      dir="rtl"
                      lang="ar-TN"
                      className="text-sm font-semibold leading-snug text-foreground break-words"
                    >
                      {video.titleTunisianAr}
                    </p>
                    {localizedSub ? (
                      <p className="text-xs leading-relaxed text-muted-foreground break-words">
                        {localizedSub}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-1.5 pt-1 text-xs font-medium text-primary">
                    <PlayCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 break-words">{h.watchOnYouTube}</span>
                    <ExternalLink className="ms-auto h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </div>
                </div>
              </a>
            );
          })}
        </div>
      </section>

      {/* Chaîne YouTube + Bouton Support WhatsApp */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardContent className="flex flex-col justify-between gap-3 p-4 sm:p-6">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <PlayCircle className="h-5 w-5 shrink-0 text-red-500" aria-hidden="true" />
                <h2 className="text-base font-semibold leading-snug break-words">
                  {h.channelCta}
                </h2>
              </div>
              <p className="text-xs text-muted-foreground break-words">
                https://www.youtube.com/@e-compartenaire
              </p>
            </div>
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-auto min-h-9 w-full justify-between whitespace-normal px-3 py-2 text-start text-xs sm:w-fit"
            >
              <a
                href={HELP_YOUTUBE_CHANNEL_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="min-w-0 break-words">{h.channelCta}</span>
                <ExternalLink className="ms-2 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            </Button>
          </CardContent>
        </Card>

        <Card className="border-emerald-500/25 bg-emerald-500/5" data-testid="help-whatsapp-card">
          <CardContent className="flex flex-col justify-between gap-3 p-4 sm:p-6">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <MessageCircle
                  className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <h2 className="text-base font-semibold leading-snug break-words">
                  {h.whatsappTitle}
                </h2>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground break-words">
                {h.whatsappSubtitle.split("{number}")[0]}
                <bdi
                  dir="ltr"
                  style={{ direction: "ltr", unicodeBidi: "isolate" }}
                  className="inline-block whitespace-nowrap font-semibold text-foreground"
                >
                  {WHATSAPP_SUPPORT.displayNumber}
                </bdi>
                {h.whatsappSubtitle.split("{number}")[1] ?? ""}
              </p>
            </div>
            <Button
              asChild
              size="sm"
              className="h-auto min-h-9 w-full justify-between whitespace-normal bg-emerald-600 px-3 py-2 text-start text-xs text-white hover:bg-emerald-700 sm:w-fit"
            >
              <a
                href={WHATSAPP_SUPPORT.href}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="flex items-center gap-2 min-w-0 break-words">
                  <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {h.whatsappCta.split("{number}")[0]}
                    <bdi
                      dir="ltr"
                      style={{ direction: "ltr", unicodeBidi: "isolate" }}
                      className="inline-block whitespace-nowrap"
                    >
                      {WHATSAPP_SUPPORT.displayNumber}
                    </bdi>
                    {h.whatsappCta.split("{number}")[1] ?? ""}
                  </span>
                </span>
                <ExternalLink className="ms-2 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
