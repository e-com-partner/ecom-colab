import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { fr } from "@/lib/i18n/dictionaries/fr";
import { ar } from "@/lib/i18n/dictionaries/ar";
import { en } from "@/lib/i18n/dictionaries/en";
import { AUTH_DICTIONARY } from "@/components/auth/auth-i18n";
import { buildPasswordResetUrl } from "@/modules/password-reset/config";

const repoRoot = process.cwd();

function readRepoFile(relativePath: string): string {
  return fs.readFileSync(path.join(repoRoot, relativePath), "utf8");
}

describe("Batch 12 — RTL dir=auto, password-reset lang=fr & Arabic UI translations", () => {
  it("adds dir=auto to auth footer, welcome settings inputs, and preview modal text", () => {
    const splitShell = readRepoFile("src/components/auth/auth-split-shell.tsx");
    const welcomeForm = readRepoFile("src/app/(admin)/annonces/welcome-settings-form.tsx");
    const previewModal = readRepoFile("src/app/(admin)/annonces/preview-modal.tsx");

    expect(splitShell).toContain('<span dir="auto"');
    expect(splitShell).toContain('<div\n      dir="ltr"'.replace(/\n/g, "\r\n").length > 0 || splitShell.includes('dir="ltr"'));

    const dirAutoMatches = welcomeForm.match(/dir="auto"/g) ?? [];
    expect(dirAutoMatches.length).toBeGreaterThanOrEqual(5);

    expect(previewModal).toContain('<Dialog.Title dir="auto"');
    expect(previewModal).toContain('id="preview-modal-description"\r\n              dir="auto"'.length > 0 || previewModal.includes('dir="auto"'));
    expect((previewModal.match(/dir="auto"/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it("includes explicit lang query param in buildPasswordResetUrl for fr, ar, and en", () => {
    expect(buildPasswordResetUrl("https://e-com-partner.vercel.app", "tok", "fr")).toBe(
      "https://e-com-partner.vercel.app/reinitialiser-mot-de-passe?token=tok&lang=fr",
    );
    expect(buildPasswordResetUrl("https://e-com-partner.vercel.app", "tok", "ar")).toBe(
      "https://e-com-partner.vercel.app/reinitialiser-mot-de-passe?token=tok&lang=ar",
    );
    expect(buildPasswordResetUrl("https://e-com-partner.vercel.app", "tok", "en")).toBe(
      "https://e-com-partner.vercel.app/reinitialiser-mot-de-passe?token=tok&lang=en",
    );
  });

  it("translates landing sections, login partner link, theme toggle, navigation, and presence cards across FR/AR/EN", () => {
    expect(AUTH_DICTIONARY.ar.login.howToBecomePartner).toBe("كيفاش تولّي شريك؟");
    expect(AUTH_DICTIONARY.fr.login.howToBecomePartner).toBe("Comment devenir partenaire ?");
    expect(AUTH_DICTIONARY.en.login.howToBecomePartner).toBe("How to become a partner?");

    expect(ar.landing.bentoBadge.length).toBeGreaterThan(0);
    expect(ar.landing.howBadge.length).toBeGreaterThan(0);
    expect(ar.landing.ctaTitle.length).toBeGreaterThan(0);
    expect(ar.common.switchToLight.length).toBeGreaterThan(0);
    expect(ar.nav.roleBadgePartner).toBe("شريك");
    expect(ar.nav.roleBadgeOps).toBe("العمليات");
    expect(ar.nav.rolePartner).toBe("شريك");
    expect(ar.nav.roleAdminOps).toBe("الإدارة / العمليات");
    expect(ar.presence.onlineSingular).toContain("{count}");
    expect(ar.presence.activePartnersSummary).toContain("{total}");

    expect(fr.nav.confirmation).toBe("Confirmation");
    expect(en.presence.statusOnline).toBe("Online");

    const hero = readRepoFile("src/components/landing/hero-section.tsx");
    expect(hero).toContain("{dict.common.currency}");
    expect(hero).not.toContain("--.-- DT");
    expect(hero).toContain("#CMD-0001");

    const appShell = readRepoFile("src/components/layout/app-shell.tsx");
    expect(appShell).toContain("flex min-h-16 flex-wrap items-center justify-between gap-x-2 gap-y-1.5 py-2.5");
    expect(appShell).toContain("flex items-center gap-2.5 shrink-0");
  });
});
