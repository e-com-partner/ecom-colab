"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n";
import {
  ArrowRight,
  Megaphone,
  PartyPopper,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CelebrationConfetti } from "./confetti";
import { WelcomeOnboardingModal } from "./welcome-onboarding-modal";
import {
  dismissPartnerPopupAction,
  trackPopupDisplayedAction,
} from "@/modules/announcements/actions";
import type { PartnerPopupPayload } from "@/modules/announcements/service";

type Props = {
  initialPopup: PartnerPopupPayload | null;
  partnerId: string;
};

/**
 * Module-level Set that persists across page navigations within the same
 * browser session. Tracks IDs of popups that were already dismissed or
 * displayed so that re-renders caused by layout server components running
 * again on each navigation do not cause the same popup to reappear.
 */
const _dismissedPopupIds = new Set<string>();
const emptySubscribe = () => () => {};
const LTR_STYLE = { direction: "ltr", unicodeBidi: "isolate" } as const;

export function FullscreenPopupModal({ initialPopup, partnerId: _partnerId }: Props) {
  const router = useRouter();
  const { dict, isRtl, locale } = useI18n();
  const t = dict.announcements;

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  // If the incoming popup has already been dismissed this session, suppress it.
  const resolvedInitial =
    initialPopup && _dismissedPopupIds.has(initialPopup.id) ? null : initialPopup;

  const [popup, setPopup] = useState<PartnerPopupPayload | null>(resolvedInitial);

  // Sync with server when layout re-renders supply a NEW popup (different id).
  const prevInitialId = useRef<string | null>(resolvedInitial?.id ?? null);
  useEffect(() => {
    if (!initialPopup) return;
    // Already dismissed this session — do not show.
    if (_dismissedPopupIds.has(initialPopup.id)) return;
    // New popup (different from what we last tracked) — show it.
    if (initialPopup.id !== prevInitialId.current) {
      prevInitialId.current = initialPopup.id;
      setPopup(initialPopup);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPopup?.id]);
  const [closing, setClosing] = useState(false);
  const [imageError, setImageError] = useState(false);

  // Track display for analytics (once per popup id).
  useEffect(() => {
    if (popup?.id) {
      void trackPopupDisplayedAction(popup.id);
    }
  }, [popup?.id]);

  // Lock page scrolling while any popup (WELCOME, LEVEL_UP, or announcement) is open.
  const isPopupOpen = Boolean(popup);
  useEffect(() => {
    if (!mounted || !isPopupOpen) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [mounted, isPopupOpen]);

  if (!mounted || !popup) return null;

  const handleClose = async () => {
    if (!popup) return;
    // Immediately register as dismissed so navigation re-renders don't re-show it.
    _dismissedPopupIds.add(popup.id);
    setClosing(true);
    await dismissPartnerPopupAction(popup.id, false);
    setTimeout(() => {
      setPopup(null);
      setClosing(false);
    }, 250);
  };

  const handleAction = async () => {
    if (!popup) return;
    // Immediately register as dismissed so navigation re-renders don't re-show it.
    _dismissedPopupIds.add(popup.id);
    setClosing(true);
    await dismissPartnerPopupAction(popup.id, true);
    setTimeout(() => {
      setPopup(null);
      setClosing(false);
      if (popup.buttonUrl) {
        if (popup.buttonUrl.startsWith("http")) {
          window.open(popup.buttonUrl, "_blank", "noopener,noreferrer");
        } else {
          router.push(popup.buttonUrl);
        }
      }
    }, 200);
  };

  const isLevelUp = popup.type === "LEVEL_UP";
  const isWelcome = popup.type === "WELCOME";

  // Dedicated Premium Welcome Onboarding Modal
  if (isWelcome) {
    return (
      <WelcomeOnboardingModal
        isOpen={Boolean(popup)}
        onClose={handleClose}
        onAction={handleAction}
        title={popup.title}
        subtitle={popup.message}
        buttonText={popup.buttonText}
        themeColor={popup.themeColor}
        bannerText={(popup.metadata?.bannerText as string) || undefined}
        badgeText={popup.badgeText}
        isClosing={closing}
      />
    );
  }

  // Level Up Metadata
  const oldLevelRaw = popup.metadata?.previousLevel ?? 1;
  const newLevelRaw = popup.metadata?.newLevel ?? 2;
  const isOldNumeric = typeof oldLevelRaw === "number" || /^\d+$/.test(String(oldLevelRaw));
  const isNewNumeric = typeof newLevelRaw === "number" || /^\d+$/.test(String(newLevelRaw));

  const oldLevelDisplay = isOldNumeric
    ? t.levelNumber.replace("{level}", String(oldLevelRaw))
    : String(oldLevelRaw);
  const newLevelDisplay = isNewNumeric
    ? t.levelNumber.replace("{level}", String(newLevelRaw))
    : String(newLevelRaw);

  const rateNumber = Number(
    popup.metadata?.newRate ?? popup.metadata?.sharePercentage ?? 0.07,
  );
  const ratePercent = Math.round(rateNumber <= 1 ? rateNumber * 100 : rateNumber);
  const benefits = (popup.metadata?.benefits as string) || null;
  const upgradeDate = popup.metadata?.upgradeDate
    ? new Date(popup.metadata.upgradeDate as string).toLocaleDateString("fr-FR", {
        timeZone: "Africa/Tunis",
      })
    : null;

  const benefitsLabel =
    locale === "ar" ? "المزايا : " : locale === "en" ? "Benefits: " : "Avantages : ";
  const continueFallback =
    locale === "ar" ? "متابعة" : locale === "en" ? "Continue" : "Continuer";

  return createPortal(
    <div
      dir={isRtl ? "rtl" : "ltr"}
      data-testid="fullscreen-popup-overlay"
      className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 transition-opacity duration-300 ${
        closing ? "opacity-0" : "opacity-100"
      }`}
      role="dialog"
      aria-modal="true"
    >
      {/* Celebration Confetti for Level Up */}
      {isLevelUp && <CelebrationConfetti duration={4500} />}

      {/* Backdrop with strong blur (above z-30 bottom nav & z-40 chat widget) */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-md transition-opacity"
        onClick={handleClose}
        aria-hidden="true"
      />

      {/* Modal Container: viewport-capped with internal scroll & pinned close/action buttons */}
      <div
        data-testid="fullscreen-popup-card"
        className={`relative z-10 flex w-full max-w-lg max-h-[calc(100dvh-2rem)] flex-col overflow-hidden rounded-2xl border bg-card shadow-2xl transition-all duration-300 ${
          closing ? "scale-95 opacity-0" : "scale-100 opacity-100"
        } ${
          isLevelUp
            ? "border-amber-500/40 shadow-amber-500/10"
            : "border-border shadow-xl"
        }`}
      >
        {/* Pinned Close Button (RTL-aware via logical end positioning) */}
        <button
          type="button"
          onClick={handleClose}
          data-testid="fullscreen-popup-close-x"
          className="absolute end-3 top-3 sm:end-4 sm:top-4 z-20 rounded-full bg-card/85 p-2 text-muted-foreground backdrop-blur-xs transition-colors hover:bg-muted hover:text-foreground"
          aria-label={dict.common.close}
        >
          <X className="h-5 w-5" />
        </button>

        {/* Scrollable Content Body */}
        <div
          data-testid="fullscreen-popup-body"
          className="flex-1 min-h-0 overflow-y-auto px-5 pt-10 pb-4 sm:px-8 sm:pt-8 sm:pb-5"
        >
          <div className="flex flex-col items-center text-center">
            {isLevelUp ? (
              <div className="relative mb-4 sm:mb-5 flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full bg-linear-to-tr from-amber-500/20 via-yellow-500/30 to-amber-400/20 ring-8 ring-amber-500/10">
                <PartyPopper className="h-8 w-8 sm:h-10 sm:w-10 text-amber-500 motion-safe:animate-bounce" />
                <div className="absolute -top-1 -end-1 rounded-full bg-amber-500 p-1 text-white shadow-xs">
                  <Sparkles className="h-4 w-4" />
                </div>
              </div>
            ) : (
              <div className="mb-4 sm:mb-5 flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-primary/10 text-primary ring-6 ring-primary/5">
                <Megaphone className="h-7 w-7 sm:h-8 sm:w-8" />
              </div>
            )}

            {/* Badge */}
            {isLevelUp ? (
              <Badge className="mb-3 bg-amber-500/15 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20 border-amber-500/30 gap-1.5 px-3 py-1 font-semibold text-xs uppercase tracking-wider">
                <TrendingUp className="h-3.5 w-3.5" /> {t.levelPromotionBadge}
              </Badge>
            ) : (
              <Badge variant="outline" className="mb-3 px-3 py-1 text-xs uppercase tracking-wider">
                {popup.announcementType || t.title}
              </Badge>
            )}

            {/* Title */}
            <h2 dir="auto" className="text-lg sm:text-2xl font-bold tracking-tight text-foreground break-words">
              {popup.title}
            </h2>

            {/* Special Visual: Level Progression comparison */}
            {isLevelUp && (
              <div className="my-4 w-full rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5 sm:p-4 text-start">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-muted-foreground mb-2">
                  <span>{t.officialProgression}</span>
                  <span className="text-amber-600 dark:text-amber-400 font-semibold">
                    {t.validatedByAdmin}
                  </span>
                </div>
                <div className="flex items-center justify-around gap-2 py-2">
                  <div className="text-center">
                    <div className="text-xs text-muted-foreground">{t.oldLevel}</div>
                    <div className="mt-1 text-base sm:text-lg font-bold text-muted-foreground line-through">
                      {oldLevelDisplay}
                    </div>
                  </div>
                  <ArrowRight
                    className="h-5 w-5 shrink-0 text-amber-500 rtl:rotate-180"
                    aria-hidden="true"
                  />
                  <div className="text-center">
                    <div className="text-xs text-amber-600 dark:text-amber-400 font-semibold">
                      {t.newLevelStatus}
                    </div>
                    <div className="mt-1 text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400">
                      {newLevelDisplay}
                    </div>
                  </div>
                </div>

                {ratePercent > 0 && (
                  <div className="mt-3 pt-3 border-t border-amber-500/20 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="text-muted-foreground">{t.newCommissionRate}</span>
                    <span className="font-bold text-base bg-amber-500/20 px-2.5 py-0.5 rounded-md text-amber-700 dark:text-amber-300">
                      <bdi dir="ltr" style={LTR_STYLE}>
                        {ratePercent} %
                      </bdi>
                    </span>
                  </div>
                )}

                {benefits && (
                  <div className="mt-3 pt-3 border-t border-amber-500/20 text-xs text-muted-foreground text-start leading-relaxed break-words">
                    <span className="font-semibold text-foreground">{benefitsLabel}</span>
                    <span dir="auto">{benefits}</span>
                  </div>
                )}

                {upgradeDate && (
                  <div className="mt-2 text-[11px] text-muted-foreground/80 text-end">
                    <bdi dir="ltr" style={LTR_STYLE}>
                      {upgradeDate}
                    </bdi>
                  </div>
                )}
              </div>
            )}

            {/* Optional Image */}
            {popup.imageUrl && !imageError && (
              <div className="my-3 h-40 sm:h-48 w-full shrink-0 overflow-hidden rounded-xl bg-muted border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={popup.imageUrl}
                  alt={popup.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                  onError={() => setImageError(true)}
                />
              </div>
            )}

            {/* Body Message */}
            <p
              dir="auto"
              className="mt-2.5 text-sm sm:text-base leading-relaxed text-muted-foreground whitespace-pre-line break-words"
            >
              {popup.message}
            </p>
          </div>
        </div>

        {/* Pinned Action Footer (always reachable without scrolling the page) */}
        <div className="flex w-full shrink-0 flex-col gap-2 border-t border-border/60 bg-card px-5 py-3.5 sm:flex-row sm:gap-3 sm:px-8 sm:py-4">
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            data-testid="fullscreen-popup-close-btn"
            className="w-full sm:w-auto order-2 sm:order-1"
          >
            {dict.common.close}
          </Button>
          <Button
            type="button"
            onClick={handleAction}
            data-testid="fullscreen-popup-action-btn"
            className={`w-full flex-1 order-1 sm:order-2 gap-2 text-sm font-semibold shadow-md ${
              isLevelUp
                ? "bg-amber-600 hover:bg-amber-700 text-white"
                : ""
            }`}
          >
            <span>{popup.buttonText || continueFallback}</span>
            <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
