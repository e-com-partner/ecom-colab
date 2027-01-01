"use client";

import React, { createContext, useContext, useCallback, useEffect, useSyncExternalStore } from "react";
import { AUTH_DICTIONARY, type AuthDictionary, type AuthLang } from "./auth-i18n";
import { DEFAULT_LOCALE, isRTL } from "@/lib/i18n/types";
import { useI18n } from "@/lib/i18n/context";

interface AuthLanguageContextType {
  lang: AuthLang;
  setLang: (lang: AuthLang) => void;
  t: AuthDictionary;
  isRtl: boolean;
  mounted: boolean;
}

function isValidAuthLang(val: string | null | undefined): val is AuthLang {
  return val === "ar" || val === "en" || val === "fr";
}

function readLanguageCookie(): AuthLang | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)ep_lang=([^;]+)/);
  const val = match?.[1];
  return isValidAuthLang(val) ? val : null;
}

function writeLanguageCookie(lang: AuthLang) {
  if (typeof document === "undefined") return;
  document.cookie = `ep_lang=${lang}; path=/; max-age=31536000; SameSite=Lax`;
}

const AuthLanguageContext = createContext<AuthLanguageContextType>({
  lang: DEFAULT_LOCALE,
  setLang: () => {},
  t: AUTH_DICTIONARY[DEFAULT_LOCALE],
  isRtl: isRTL(DEFAULT_LOCALE),
  mounted: false,
});

const subscribe = (callback: () => void) => {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener("ep-lang-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("ep-lang-change", callback);
  };
};

const readSnapshot = (fallbackLang: AuthLang): AuthLang => {
  try {
    if (typeof window !== "undefined") {
      const q = new URLSearchParams(window.location.search).get("lang");
      if (isValidAuthLang(q)) return q;
    }
    const storedEpLang = localStorage.getItem("ep_lang");
    if (isValidAuthLang(storedEpLang)) return storedEpLang;
    const storedAuthLang = localStorage.getItem("ep_auth_lang");
    if (isValidAuthLang(storedAuthLang)) return storedAuthLang;
    const cookieLang = readLanguageCookie();
    if (cookieLang) return cookieLang;
  } catch {
    // LocalStorage quota or access error
  }
  return fallbackLang;
};

export function AuthLanguageProvider({ children }: { children: React.ReactNode }) {
  const { locale: i18nLocale } = useI18n();
  const serverLang: AuthLang = isValidAuthLang(i18nLocale) ? i18nLocale : DEFAULT_LOCALE;
  const getSnapshot = useCallback(() => readSnapshot(serverLang), [serverLang]);
  const getServerSnapshot = useCallback((): AuthLang => serverLang, [serverLang]);
  const lang = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  // Propagate legacy localStorage-only choice ("ep_auth_lang" / "ep_lang") to the SSR cookie
  // and keep document language/direction aligned.
  useEffect(() => {
    try {
      if (!readLanguageCookie()) {
        const storedEpLang = localStorage.getItem("ep_lang");
        const storedAuthLang = localStorage.getItem("ep_auth_lang");
        const legacy = isValidAuthLang(storedEpLang)
          ? storedEpLang
          : isValidAuthLang(storedAuthLang)
            ? storedAuthLang
            : null;
        if (legacy) {
          writeLanguageCookie(legacy);
          if (!storedEpLang) localStorage.setItem("ep_lang", legacy);
          if (!storedAuthLang) localStorage.setItem("ep_auth_lang", legacy);
        }
      }
    } catch {
      // Ignore storage or cookie access errors
    }
    if (typeof document !== "undefined") {
      document.documentElement.lang = lang;
      document.documentElement.dir = isRTL(lang) ? "rtl" : "ltr";
    }
  }, [lang]);

  const setLang = useCallback((newLang: AuthLang) => {
    if (!isValidAuthLang(newLang)) return;
    try {
      localStorage.setItem("ep_auth_lang", newLang);
      localStorage.setItem("ep_lang", newLang);
    } catch {
      // LocalStorage access restricted
    }
    writeLanguageCookie(newLang);
    if (typeof window !== "undefined") {
      try {
        const url = new URL(window.location.href);
        if (url.searchParams.has("lang")) {
          url.searchParams.set("lang", newLang);
          window.history.replaceState(
            window.history.state,
            "",
            `${url.pathname}${url.search}${url.hash}`,
          );
        }
      } catch {
        // History replaceState restricted
      }
      document.documentElement.lang = newLang;
      document.documentElement.dir = isRTL(newLang) ? "rtl" : "ltr";
      window.dispatchEvent(new Event("ep-lang-change"));
    }
  }, []);

  const currentDict = AUTH_DICTIONARY[lang] ?? AUTH_DICTIONARY[DEFAULT_LOCALE];
  const isRtl = currentDict.dir === "rtl";

  return (
    <AuthLanguageContext.Provider
      value={{
        lang,
        setLang,
        t: currentDict,
        isRtl,
        mounted: true,
      }}
    >
      {children}
    </AuthLanguageContext.Provider>
  );
}

export function useAuthLanguage(): AuthLanguageContextType {
  return useContext(AuthLanguageContext);
}
