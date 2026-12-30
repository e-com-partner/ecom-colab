import {
  getAuthPagesDesign,
  getDeliveryPartnersConfig,
  getPlatformBranding,
} from "@/modules/branding/service";
import type { ResolvedBranding } from "@/modules/branding/defaults";

export async function getAuthPageShellData() {
  const [authDesign, platformBranding, deliveryPartnersConfig] =
    await Promise.all([
      getAuthPagesDesign(),
      getPlatformBranding(),
      getDeliveryPartnersConfig(),
    ]);

  const localizedAuthDesign = authDesign;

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
