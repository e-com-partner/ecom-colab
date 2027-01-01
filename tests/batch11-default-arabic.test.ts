import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_LOCALE, LOCALE_INFOS, isRTL } from "@/lib/i18n/types";
import { getServerLocale } from "@/lib/i18n/server";
import { getUserLocale } from "@/modules/notifications/service";
import type { PrismaClient } from "@prisma/client";

const repoRoot = process.cwd();

function readRepoFile(relativePath: string): string {
  return fs.readFileSync(path.join(repoRoot, relativePath), "utf8");
}

describe("Batch 11 — Default Arabic locale & cookie/localStorage sync", () => {
  it("sets DEFAULT_LOCALE to ar with RTL metadata", () => {
    expect(DEFAULT_LOCALE).toBe("ar");
    expect(isRTL(DEFAULT_LOCALE)).toBe(true);
    expect(LOCALE_INFOS[DEFAULT_LOCALE].dir).toBe("rtl");
  });

  it("getServerLocale falls back to ar outside request context or without cookie", async () => {
    await expect(getServerLocale()).resolves.toBe("ar");
  });

  it("getUserLocale uses DEFAULT_LOCALE ('ar') when no saved setting exists and respects saved preferences", async () => {
    const emptyDb = {
      systemSetting: { findUnique: vi.fn().mockResolvedValue(null) },
    } as unknown as PrismaClient;
    await expect(getUserLocale("u-new", emptyDb)).resolves.toBe("ar");

    const frDb = {
      systemSetting: { findUnique: vi.fn().mockResolvedValue({ value: "fr" }) },
    } as unknown as PrismaClient;
    await expect(getUserLocale("u-fr", frDb)).resolves.toBe("fr");
  });

  it("keeps useI18n fallback outside I18nProvider consistent with DEFAULT_LOCALE (dir=rtl, isRtl=true)", () => {
    const contextSrc = readRepoFile("src/lib/i18n/context.tsx");
    expect(contextSrc).toContain("const fallbackIsRtl = isRTL(DEFAULT_LOCALE);");
    expect(contextSrc).toContain('dir: fallbackIsRtl ? "rtl" : "ltr"');
    expect(contextSrc).toContain("isRtl: fallbackIsRtl");
  });

  it("uses DEFAULT_LOCALE in auth language context, toggle, and marketing showcase and syncs ep_lang cookie + ep_auth_lang", () => {
    const authCtxSrc = readRepoFile("src/components/auth/auth-language-context.tsx");
    const toggleSrc = readRepoFile("src/components/auth/auth-language-toggle.tsx");
    const showcaseSrc = readRepoFile("src/components/auth/auth-marketing-showcase.tsx");
    const layoutSrc = readRepoFile("src/app/layout.tsx");

    expect(authCtxSrc).toContain("lang: DEFAULT_LOCALE");
    expect(authCtxSrc).toContain("t: AUTH_DICTIONARY[DEFAULT_LOCALE]");
    expect(authCtxSrc).toContain("isRtl: isRTL(DEFAULT_LOCALE)");
    expect(authCtxSrc).toContain('localStorage.setItem("ep_auth_lang", newLang)');
    expect(authCtxSrc).toContain('localStorage.setItem("ep_lang", newLang)');
    expect(authCtxSrc).toContain("writeLanguageCookie(newLang)");
    expect(authCtxSrc).toContain("new URLSearchParams(window.location.search).get(\"lang\")");

    expect(toggleSrc).toContain("opt.id === DEFAULT_LOCALE");
    expect(showcaseSrc).toContain("forcedLang || contextLang || DEFAULT_LOCALE");

    // Pre-paint root script propagates legacy ep_auth_lang -> ep_lang cookie and defaults unknown/empty to 'ar'/'rtl'
    expect(layoutSrc).toContain("ep_auth_lang");
    expect(layoutSrc).toContain("document.documentElement.lang = 'ar'");
    expect(layoutSrc).toContain("document.documentElement.dir = 'rtl'");
  });
});
