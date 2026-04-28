import type { CompanyBranding } from "@/types/auth";

export const DAE_DEFAULTS: CompanyBranding = {
  primaryColor: "#3B82F6",
  accentColor:  "#60A5FA",
  bgColor:      "#0A0F1E",
  fontFamily:   "Inter",
  logoUrl:      null,
  companyName:  "DAE",
};

export function mergeBranding(
  b: CompanyBranding | null | undefined
): CompanyBranding {
  if (!b) return DAE_DEFAULTS;
  return {
    primaryColor: b.primaryColor || DAE_DEFAULTS.primaryColor,
    accentColor:  b.accentColor  || DAE_DEFAULTS.accentColor,
    bgColor:      b.bgColor      || DAE_DEFAULTS.bgColor,
    fontFamily:   b.fontFamily   || DAE_DEFAULTS.fontFamily,
    logoUrl:      b.logoUrl      ?? DAE_DEFAULTS.logoUrl,
    companyName:  b.companyName  || DAE_DEFAULTS.companyName,
  };
}

/** Maps branding keys to CSS custom-property names injected at :root */
export const BRAND_CSS_VARS = {
  primaryColor: "--brand-primary",
  accentColor:  "--brand-accent",
  bgColor:      "--brand-bg",
  fontFamily:   "--brand-font",
} as const;
