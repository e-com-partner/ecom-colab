import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import sitemap, { getCanonicalBaseUrl } from "@/app/sitemap";
import robots from "@/app/robots";
import { alt, contentType, size } from "@/app/opengraph-image";
import { fr } from "@/lib/i18n/dictionaries/fr";
import { en } from "@/lib/i18n/dictionaries/en";
import { ar } from "@/lib/i18n/dictionaries/ar";
import { AUTH_DICTIONARY } from "@/components/auth/auth-i18n";
import { LANES } from "@/modules/logistics/queries";

function readSource(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
}

describe("Batch 2 — SEO, sitemap, og:image, and public routing", () => {
  it("exposes public homepage, terms, og:image, and sitemap rules in middleware", () => {
    const mw = readSource("src/middleware.ts");
    expect(mw).toContain('pathname === "/"');
    expect(mw).toContain('pathname === "/conditions-utilisation"');
    expect(mw).toContain('pathname === "/sitemap.xml"');
    expect(mw).toContain('pathname === "/opengraph-image"');
    expect(mw).toContain("if (!user && !isPublic)");
  });

  it("generates a valid sitemap with public entry points", () => {
    const base = getCanonicalBaseUrl();
    expect(base).toMatch(/^https?:\/\//);

    const entries = sitemap();
    const urls = entries.map((e) => e.url);
    expect(urls).toContain(`${base}/`);
    expect(urls).toContain(`${base}/devenir-partenaire`);
    expect(urls).toContain(`${base}/conditions-utilisation`);
    expect(urls).toContain(`${base}/login`);
    expect(urls).toContain(`${base}/register`);
    expect(urls.some((u) => u.includes("/dashboard"))).toBe(false);
    expect(urls.some((u) => u.includes("/finance"))).toBe(false);
  });

  it("generates robots.txt pointing to sitemap and disallowing private routes", () => {
    const res = robots();
    expect(res.sitemap).toBe(`${getCanonicalBaseUrl()}/sitemap.xml`);
    const rule = Array.isArray(res.rules) ? res.rules[0] : res.rules;
    expect(rule.disallow).toContain("/dashboard");
    expect(rule.disallow).toContain("/parametres");
  });

  it("configures og:image dimensions, contentType, and layout OpenGraph metadata", () => {
    expect(size).toEqual({ width: 1200, height: 630 });
    expect(contentType).toBe("image/png");
    expect(alt).toContain("EcomPartner");

    const layout = readSource("src/app/layout.tsx");
    expect(layout).toContain("metadataBase:");
    expect(layout).toContain("openGraph:");
    expect(layout).toContain('url: "/opengraph-image"');
    expect(layout).toContain("twitter:");
  });
});

describe("Batch 2 — Terms of Use and registration link", () => {
  it("provides FR/EN/AR terms links in auth-i18n and links /conditions-utilisation in registration & footer", () => {
    for (const lang of ["fr", "en", "ar"] as const) {
      expect(AUTH_DICTIONARY[lang].register.termsPrefix.length).toBeGreaterThan(0);
      expect(AUTH_DICTIONARY[lang].register.termsLinkText.length).toBeGreaterThan(0);
      expect(AUTH_DICTIONARY[lang].register.termsSuffix.length).toBeGreaterThan(0);
    }

    const regForm = readSource("src/app/(auth)/register/register-form.tsx");
    expect(regForm).toContain('href="/conditions-utilisation"');

    const footer = readSource("src/components/landing/footer.tsx");
    expect(footer).toContain('href="/conditions-utilisation"');
  });
});

describe("Batch 2 — Settings System Health link & English/Arabic/French Hub Strings", () => {
  it("links /parametres/system from Settings hub and restricts Telegram settings inside system page to SUPER_ADMIN", () => {
    const settingsHub = readSource("src/app/(admin)/parametres/page.tsx");
    expect(settingsHub).toContain('href="/parametres/system"');
    expect(settingsHub).toContain("dict.settingsHub.systemStatusTitle");

    const sysPage = readSource("src/app/(admin)/parametres/system/page.tsx");
    expect(sysPage).toContain('requireSession(["SUPER_ADMIN", "ADMIN"])');
    expect(sysPage).toContain('session.role === "SUPER_ADMIN"');
  });

  it("has complete non-empty English, French, and Arabic strings for adminReferralHub and settingsHub", () => {
    const frKeys = Object.keys(fr.adminReferralHub).sort();
    const enKeys = Object.keys(en.adminReferralHub).sort();
    const arKeys = Object.keys(ar.adminReferralHub).sort();
    expect(enKeys).toEqual(frKeys);
    expect(arKeys).toEqual(frKeys);

    for (const key of frKeys) {
      const k = key as keyof typeof en.adminReferralHub;
      expect(en.adminReferralHub[k].trim().length).toBeGreaterThan(0);
      expect(fr.adminReferralHub[k].trim().length).toBeGreaterThan(0);
      expect(ar.adminReferralHub[k].trim().length).toBeGreaterThan(0);
    }

    expect(en.adminReferralHub.title).toBe("Referral & Commissions Hub");
    expect(en.adminReferralHub.activeLinks).toBe("Active Links");
    expect(en.settingsHub.systemStatusTitle).toBe("System Status");
    expect(en.settingsHub.systemStatusDesc.length).toBeGreaterThan(10);
  });

  it("localizes ShipmentCard and AdminReferralHub page without French-only date/field strings", () => {
    const shipmentCard = readSource("src/app/(admin)/commandes/[id]/shipment-card.tsx");
    expect(shipmentCard).toContain("useI18n");
    expect(shipmentCard).toContain("Delivery / Parcel");
    expect(shipmentCard).toContain("Carrier");
    expect(shipmentCard).toContain("Tracking number");
    expect(shipmentCard).toContain('locale === "ar"');

    const parrainagePage = readSource("src/app/(admin)/partenaires/parrainage/page.tsx");
    expect(parrainagePage).toContain("dict.adminReferralHub");
    expect(parrainagePage).not.toContain(">Liens actifs<");
    expect(parrainagePage).not.toContain('toLocaleDateString("fr-FR"');
  });

  it("prevents desktop headline hyphen wrapping in AuthMarketingShowcase and LoginHeroVisual", () => {
    const showcase = readSource("src/components/auth/auth-marketing-showcase.tsx");
    expect(showcase).toContain("\\u2011");

    const heroVisual = readSource("src/components/auth/login-hero-visual.tsx");
    expect(heroVisual).toContain("\\u2011");
  });

  it("uses accurate direct-referral 5-tier copy across FR/EN/AR landing dictionaries and bento", () => {
    const dictCombined = JSON.stringify({ fr: fr.landing, en: en.landing, ar: ar.landing });
    expect(dictCombined).not.toContain("Jusqu'à 4 niveaux");
    expect(dictCombined).not.toContain("multi-niveaux");
    expect(dictCombined).not.toContain("sur plusieurs niveaux");
    expect(dictCombined).not.toContain("عبر 4 مستويات");
    expect(dictCombined).not.toContain("متعددة المستويات");
    expect(dictCombined).not.toContain("Up to 4 tiers");
    expect(dictCombined).not.toContain("multi-tier");
    expect(fr.landing.multiLevelComm).toBe("5 paliers de taux, commission sur vos filleuls directs");

    const bento = readSource("src/components/landing/features-bento.tsx");
    expect(bento).not.toContain("Multi-Niveaux");
    expect(bento).not.toContain("sur plusieurs niveaux");
  });

  it("clips decorative blurs on Home landing sections and drops unsupported Terms operator footnote", () => {
    const landing = readSource("src/components/landing/landing-page.tsx");
    expect(landing).toContain("overflow-x-clip");

    const howItWorks = readSource("src/components/landing/how-it-works.tsx");
    expect(howItWorks).toContain("overflow-x-clip");

    const terms = readSource("src/components/legal/terms-content.tsx");
    expect(terms).not.toContain("draftNoteTitle");
    expect(terms).not.toContain("fixées par l'exploitant");
    expect(terms).toContain("Brandita Lab");
    expect(terms).toContain("ecom.partenaire@gmail.com");
    expect(terms).toContain("4,000 DT");
    expect(terms).toContain("4.000 DT");
    expect(terms).toContain("4.000 د.ت");
    expect(terms).toContain("négatif");
    expect(terms).toContain("negative");
    expect(terms).toContain("سالباً");

    const authShell = readSource("src/components/auth/auth-split-shell.tsx");
    expect(authShell).toContain("left-4 lg:left-auto lg:right-4");

    const schema = readSource("prisma/schema.prisma");
    expect(schema).toContain("model RateLimitBucket");
    expect(schema).toContain("returnFeePolicy");
  });

  it("updates registration marketing copy and completes localization for OrderStatusActions, SystemHealth, and TelegramSettings", () => {
    const authDefaults = readSource("src/modules/branding/auth-design-defaults.ts");
    expect(authDefaults).toContain(
      "Rejoignez le réseau de vendeurs e-commerce en Tunisie. Accès au catalogue et suivi en temps réel après validation de votre compte.",
    );
    expect(authDefaults).toContain(
      "انضم إلى شبكة البائعين في التجارة الإلكترونية في تونس. بعد تفعيل حسابك، تدخل للكتالوج وتتابع طلبياتك في الوقت الحقيقي.",
    );
    expect(authDefaults).toContain(
      "Join Tunisia's e-commerce seller network. Once your account is approved, browse the catalogue and track your orders live.",
    );

    const statusActions = readSource("src/app/(admin)/commandes/[id]/status-actions.tsx");
    expect(statusActions).toContain("useI18n");
    expect(statusActions).toContain("dict.statuses?.order?.[s]");

    const health = readSource("src/modules/system/health.ts");
    expect(health).toContain('locale: Locale = "fr"');
    expect(health).toContain("Database");
    expect(health).toContain("قاعدة البيانات");

    const tg = readSource("src/app/(admin)/parametres/system/telegram-settings.tsx");
    expect(tg).toContain("getServerLocale");
    expect(tg).toContain("Telegram Integration");
    expect(tg).toContain("تكامل تيليجرام (Telegram)");

    expect(fr.statuses.order.DELIVERY_FAILED).toBe("Échec de livraison");
    expect(en.statuses.order.DELIVERY_FAILED).toBe("Delivery Failed");
    expect(ar.statuses.order.DELIVERY_FAILED).toBe("فشل التوصيل");

    const commissionForm = readSource("src/app/(admin)/parametres/commission/commission-form.tsx");
    expect(commissionForm).toContain("resolveReturnCostRuleSelection");
    expect(commissionForm).toContain("RETURN_COST_RULE_OPTIONS");
    expect(commissionForm).not.toContain('"REVERSE_PENDING_EARNING"');

    const inDeliveryLane = LANES.find((l) => l.key === "IN_DELIVERY");
    const failedLane = LANES.find((l) => l.key === "DELIVERY_FAILED");
    expect(inDeliveryLane?.statuses).toEqual(["IN_DELIVERY"]);
    expect(failedLane).toMatchObject({
      key: "DELIVERY_FAILED",
      statuses: ["DELIVERY_FAILED"],
      next: "IN_DELIVERY",
      tone: "warning",
    });

    const trackingView = readSource("src/app/(partner)/suivi-commandes/tracking-view.tsx");
    expect(trackingView).toContain('order.status === "DELIVERY_FAILED"');
    expect(trackingView).toContain('? "warning"');

    // Batch 5: no guaranteed-earnings or customer-notification claims, and bell dropdown localizes DELIVERY_FAILED
    expect(ar.landing.footerDesc).not.toContain("مضمونة");
    expect(ar.landing.footerDesc).toContain("مربح ومستدام");

    const featuresBento = readSource("src/components/landing/features-bento.tsx");
    expect(featuresBento).toContain("l.bentoLogisticsDesc");
    expect(fr.landing.bentoLogisticsDesc).not.toContain("clients informés");
    expect(fr.landing.bentoLogisticsDesc).toContain("notifications aux partenaires");

    const bellDropdown = readSource("src/components/notifications/notification-center-dropdown.tsx");
    expect(bellDropdown).toContain("localizeDeliveryFailedNotification");
    expect(bellDropdown).toContain("if (initialUnreadCount !== prevInitialUnread)");

    const notifFeed = readSource("src/components/notifications/notification-feed.tsx");
    expect(notifFeed).toContain("flex-wrap sm:flex-nowrap");
    expect(notifFeed).toContain("flex w-full justify-end items-center gap-2 sm:w-auto sm:shrink-0 sm:self-start");

    const lightbox = readSource("src/components/catalogue/product-image-lightbox.tsx");
    expect(lightbox).toContain("if (!open) return null;");

    const regService = readSource("src/modules/registration/service.ts");
    expect(regService).toContain("idempotencyKey: `partner-reg:${partner.id}`");
  });
});
