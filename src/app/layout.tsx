import type { Metadata } from "next";
import { Toaster } from "sonner";
import { getDashboardDesign } from "@/modules/branding/service";
import { ThemeInjector } from "@/components/brand/theme-injector";
import { getServerLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { I18nProvider, isRTL } from "@/lib/i18n";
import { getCanonicalBaseUrl } from "./sitemap";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(getCanonicalBaseUrl()),
  title: {
    default: "EcomPartner · Operating System",
    template: "%s · EcomPartner",
  },
  description:
    "EcomPartner — Your E-commerce Business Operating System. Together, We Grow.",
  openGraph: {
    type: "website",
    siteName: "EcomPartner",
    title: "EcomPartner · Operating System",
    description:
      "Plateforme e-commerce COD & réseau de partenaires en Tunisie : catalogue, confirmation, logistique et suivi des commissions.",
    url: "/",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "EcomPartner — Plateforme E-commerce & Opérations COD",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "EcomPartner · Operating System",
    description:
      "Plateforme e-commerce COD & réseau de partenaires en Tunisie : catalogue, confirmation, logistique et suivi des commissions.",
    images: ["/opengraph-image"],
  },
  icons: {
    icon: "/brand/app-icon.svg",
    apple: "/brand/app-icon.svg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "EcomPartner",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [design, locale] = await Promise.all([
    getDashboardDesign(),
    getServerLocale(),
  ]);
  const initialDict = getDictionary(locale);

  const initialDir = isRTL(locale) ? "rtl" : "ltr";

  return (
    <html lang={locale} dir={initialDir} suppressHydrationWarning>
      <head>
        <ThemeInjector
          primaryColor={design.primaryColor}
          accentColor={design.accentColor}
          sidebarBg={design.sidebarBg}
          borderRadius={design.borderRadius}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                // Theme
                var qTheme = new URLSearchParams(window.location.search).get('theme');
                var theme = localStorage.getItem('theme');
                var supportDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                if (qTheme === 'dark' || (!qTheme && (theme === 'dark' || (!theme && supportDark)))) {
                  document.documentElement.classList.add('dark');
                } else {
                  document.documentElement.classList.remove('dark');
                }

                // Language & Direction early detection
                var qLang = new URLSearchParams(window.location.search).get('lang');
                var validLang = function(v) { return v === 'ar' || v === 'en' || v === 'fr'; };
                var storedEpLang = localStorage.getItem('ep_lang');
                var storedAuthLang = localStorage.getItem('ep_auth_lang');
                var storedLang = validLang(storedEpLang) ? storedEpLang : (validLang(storedAuthLang) ? storedAuthLang : null);
                var hasCookie = /(?:^|;\s*)ep_lang=(fr|en|ar)(?:;|$)/.test(document.cookie);
                if (!hasCookie && storedLang) {
                  document.cookie = 'ep_lang=' + storedLang + '; path=/; max-age=31536000; SameSite=Lax';
                  if (!storedEpLang) localStorage.setItem('ep_lang', storedLang);
                }
                var activeLang = validLang(qLang) ? qLang : (storedLang || '${locale}');
                if (activeLang === 'en') {
                  document.documentElement.lang = 'en';
                  document.documentElement.dir = 'ltr';
                } else if (activeLang === 'fr') {
                  document.documentElement.lang = 'fr';
                  document.documentElement.dir = 'ltr';
                } else {
                  document.documentElement.lang = 'ar';
                  document.documentElement.dir = 'rtl';
                }
              } catch (_) {}
            `,
          }}
        />
      </head>
      <body className="min-h-screen font-sans">
        <I18nProvider initialLocale={locale} initialDict={initialDict}>
          {children}
          <Toaster richColors closeButton />
        </I18nProvider>
      </body>
    </html>
  );
}
