import {
  getAuthPagesDesign,
  getDeliveryPartnersConfig,
  getPlatformBranding,
} from "@/modules/branding/service";
import type { AuthPagesDesign, ResolvedBranding } from "@/modules/branding/defaults";
import { getServerLocale } from "@/lib/i18n/server";

export async function getAuthPageShellData() {
  const [authDesign, platformBranding, deliveryPartnersConfig, locale] =
    await Promise.all([
      getAuthPagesDesign(),
      getPlatformBranding(),
      getDeliveryPartnersConfig(),
      getServerLocale(),
    ]);

  const localizedAuthDesign: AuthPagesDesign = {
    ...authDesign,
    content: {
      [locale]: authDesign.content[locale],
    } as AuthPagesDesign["content"],
  };

  const branding: ResolvedBranding = {
    name: platformBranding.platformName,
    tagline: platformBranding.platformTagline,
    logoLight: platformBranding.logoLightUrl,
    logoDark: platformBranding.logoDarkUrl,
    logoMark: platformBranding.logoMarkUrl,
    faviconUrl: platformBranding.faviconUrl || "/brand/app-icon.svg",
    primaryColor: authDesign.colors.primaryColor,
    accentColor: authDesign.colors.accentColor,
    sidebarBg: "#0B1220",
    borderRadius: "10px",
    isPartner: false,
    isCustom: false,
  };

  return {
    localizedAuthDesign,
    deliveryPartnersConfig,
    branding,
  };
}
