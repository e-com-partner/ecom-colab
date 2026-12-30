import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EcomPartnerLogo } from "@/components/brand/logo";
import {
  DEFAULT_AUTH_MARKETING_AR,
  DEFAULT_AUTH_MARKETING_EN,
  DEFAULT_AUTH_MARKETING_FR,
} from "@/modules/branding/auth-design-defaults";
import { fr, en, ar, translateKey } from "@/lib/i18n/dictionaries";

function readSrc(relPath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relPath), "utf8");
}

describe("Lot 1 Fixes (Points 4 to 8)", () => {
  it("Point 4: generates unique SVG gradient IDs across multiple EcomPartnerLogo instances", () => {
    const html = renderToStaticMarkup(
      React.createElement(
        "div",
        null,
        React.createElement(EcomPartnerLogo, { variant: "horizontal" }),
        React.createElement(EcomPartnerLogo, { variant: "horizontal" }),
        React.createElement(EcomPartnerLogo, { variant: "mark" }),
        React.createElement(EcomPartnerLogo, { variant: "mark" }),
      ),
    );

    const ids = Array.from(html.matchAll(/<linearGradient[^>]*\sid="([^"]+)"/g), (m) => m[1]);
    expect(ids.length).toBe(4);
    expect(new Set(ids).size).toBe(4);
    expect(ids).not.toContain("ep-gradient-h");
    expect(ids).not.toContain("ep-gradient-mark");
    for (const id of ids) {
      expect(html).toContain(`url(#${id})`);
    }
    expect(html).toContain('dir="ltr"');
  });

  it("Point 5: removes all raw LaTeX expressions from referral pages and breakdown modals", () => {
    const referralFiles = [
      "src/app/(partner)/parrainage/page.tsx",
      "src/app/(partner)/parrainage/partner-breakdown-modal.tsx",
      "src/app/(admin)/partenaires/parrainage/page.tsx",
      "src/app/(admin)/partenaires/parrainage/breakdown-modal.tsx",
    ];
    for (const file of referralFiles) {
      const content = readSrc(file);
      expect(content, `Raw LaTeX variable in ${file}`).not.toMatch(/\$[REPABCr]\b|\$P\s*=|\$A\s*=|\$B\s*=|\$C\s*=/);
      expect(content, `Raw LaTeX command in ${file}`).not.toMatch(/\\times|\\implies|\\%/);
    }
  });

  it("Point 6: translates partner dashboard, order form, and push account cards across fr/en/ar", () => {
    const clientFiles = [
      "src/app/(partner)/nouvelle-commande/order-form.tsx",
      "src/components/push/push-opt-in-card.tsx",
      "src/components/push/partner-push-settings.tsx",
    ];
    for (const file of clientFiles) {
      const content = readSrc(file);
      const keys = Array.from(content.matchAll(/\bt\("((?:orders|account|partnerPortal)\.[^"]+)"/g), (m) => m[1]);
      expect(keys.length).toBeGreaterThan(5);
      for (const key of keys) {
        for (const dict of [fr, en, ar]) {
          const val = translateKey(dict, key);
          expect(val, `Missing translation ${key} in ${file}`).not.toBe(key);
          expect(val.trim().length).toBeGreaterThan(0);
        }
      }
    }

    // Ensure formatted money placeholders don't duplicate currency suffix
    for (const dict of [fr, en, ar]) {
      expect(dict.orders.minSellingPriceLabel).not.toMatch(/\{price\}\s*(DT|TND|د\.ت)/);
      expect(dict.orders.catalogReferencePrice).not.toMatch(/\{price\}\s*(DT|TND|د\.ت)/);
      expect(dict.orders.priceBelowMinWarning).not.toMatch(/\{(price|minPrice)\}\s*(DT|TND|د\.ت)/);
      expect(dict.orders.insufficientContributionDesc).not.toMatch(/\{(contribution|threshold)\}\s*(DT|TND|د\.ت)/);
    }

    // Ensure server components get refreshed on locale switch
    expect(readSrc("src/lib/i18n/context.tsx")).toContain("router.refresh()");

    // Ensure previously hardcoded French strings are gone
    expect(readSrc("src/app/(partner)/nouvelle-commande/order-form.tsx")).not.toContain("Méthode de confirmation *");
    expect(readSrc("src/app/(partner)/nouvelle-commande/page.tsx")).not.toContain("Estimations calculées selon");
    expect(readSrc("src/app/(partner)/mon-compte/page.tsx")).not.toContain("Notifications Push mobiles");
  });

  it("Point 7: uses compact icon+badge button on mobile and reserves scroll padding", () => {
    const widget = readSrc("src/components/chat/floating-chat-widget.tsx");
    expect(widget).toContain("h-11 w-11 rounded-full p-0 shadow-lg lg:h-12 lg:w-auto lg:px-4");
    expect(widget).toContain("hidden text-sm font-medium lg:inline");

    const shell = readSrc("src/components/layout/app-shell.tsx");
    expect(shell).toContain("pb-44 lg:p-6");
  });

  it("Point 8: updates domain to e-com-partner.vercel.app and replaces weekly/guarantee promises with daily/48h", () => {
    const defaultsAll = [
      DEFAULT_AUTH_MARKETING_FR,
      DEFAULT_AUTH_MARKETING_AR,
      DEFAULT_AUTH_MARKETING_EN,
    ]
      .map((c) => Object.values(c).join("\n"))
      .join("\n");

    expect(defaultsAll).not.toMatch(/hebdomadaire|chaque semaine|weekly|أسبوع/i);
    expect(defaultsAll).not.toMatch(/marge garantie|guaranteed|مضمونة/i);
    expect(DEFAULT_AUTH_MARKETING_FR.feature3Desc).toContain("48h");
    expect(DEFAULT_AUTH_MARKETING_AR.feature3Desc).toContain("48");
    expect(DEFAULT_AUTH_MARKETING_EN.feature3Desc).toContain("48h");

    const uiFiles = [
      "src/components/auth/auth-marketing-showcase.tsx",
      "src/components/auth/login-hero-visual.tsx",
      "src/components/landing/hero-section.tsx",
      "src/app/(admin)/parametres/auth-design/auth-design-form.tsx",
    ];
    for (const file of uiFiles) {
      const content = readSrc(file);
      expect(content, `Legacy domain found in ${file}`).not.toContain("app.ecompartner.tn");
      expect(content, `New domain missing in ${file}`).toContain("e-com-partner.vercel.app");
    }

    const showcase = readSrc("src/components/auth/auth-marketing-showcase.tsx");
    expect(showcase).not.toContain("Paiements hebdomadaires garantis");
    expect(showcase).toContain("48h");

    for (const dict of [fr, en, ar]) {
      expect(dict.landing.weeklyPayouts).not.toMatch(/hebdomadaire|weekly|أسبوع/i);
    }
  });

  it("localizes /parrainage across fr/en/ar and enforces fixed 1-delivered-order qualification copy", () => {
    const referralClientContent = readSrc("src/app/(partner)/parrainage/referral-link-card.tsx");
    const referralCardKeys = Array.from(
      referralClientContent.matchAll(/\bt\("(partnerPortal\.referrals\.[^"]+)"/g),
      (m) => m[1],
    );
    expect(referralCardKeys.length).toBeGreaterThan(5);
    for (const key of referralCardKeys) {
      for (const dict of [fr, en, ar]) {
        const val = translateKey(dict, key);
        expect(val, `Missing translation ${key} in referral-link-card.tsx`).not.toBe(key);
        expect(val.trim().length).toBeGreaterThan(0);
      }
    }

    const breakdownModal = readSrc("src/app/(partner)/parrainage/partner-breakdown-modal.tsx");
    expect(breakdownModal).toContain("نسبة المستوى");
    expect(breakdownModal).toContain("Tier Rate");
    expect(breakdownModal).toContain("Taux du palier");
    expect(breakdownModal).not.toContain("Taux de palier");

    const referralPage = readSrc("src/app/(partner)/parrainage/page.tsx");
    const pageKeys = Array.from(
      new Set(
        Array.from(referralPage.matchAll(/\bt\.([a-zA-Z0-9_]+)\b/g), (m) => `partnerPortal.referrals.${m[1]}`),
      ),
    );
    expect(pageKeys.length).toBeGreaterThan(20);
    for (const key of pageKeys) {
      for (const dict of [fr, en, ar]) {
        const val = translateKey(dict, key);
        expect(val, `Missing page translation ${key}`).not.toBe(key);
        expect(val.trim().length).toBeGreaterThan(0);
      }
    }

    for (const key of Object.keys(fr.partnerPortal.referrals)) {
      for (const dict of [fr, en, ar]) {
        const val = translateKey(dict, `partnerPortal.referrals.${key}`);
        expect(val, `Missing dictionary translation partnerPortal.referrals.${key}`).not.toBe(
          `partnerPortal.referrals.${key}`,
        );
        expect(val.trim().length).toBeGreaterThan(0);
      }
    }

    expect(referralPage).not.toContain("3 commandes");
    expect(readSrc("src/app/(partner)/parrainage/partner-breakdown-modal.tsx")).not.toContain("Taux de palier");
    const adminSettingsForm = readSrc("src/app/(admin)/partenaires/parrainage/referral-settings-form.tsx");
    expect(adminSettingsForm).toContain("readOnly");
    expect(adminSettingsForm).toContain("disabled");

    for (const dict of [fr, en, ar]) {
      expect(dict.partnerPortal.referrals.linkCardDesc).toMatch(/1ère commande livrée|1st delivered order|تسليم أول طلبية|أول طلبية مسلّمة/);
      expect(dict.partnerPortal.referrals.referredPartnersDesc).toMatch(/1ère commande livrée|1st delivered order|تسليم أول طلبية|أول طلبية مسلّمة/);
      expect(dict.partnerPortal.referrals.commissionHistoryDesc.trim().length).toBeGreaterThan(10);
    }
  });
});
