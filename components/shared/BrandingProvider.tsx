"use client";

import { useEffect } from "react";
import { BRAND_CSS_VARS } from "@/lib/branding";
import type { CompanyBranding } from "@/types/auth";

interface Props {
  branding: CompanyBranding;
  children: React.ReactNode;
}

/**
 * Injects company branding as CSS custom properties on :root so every
 * child can consume --brand-primary, --brand-accent, --brand-bg, --brand-font.
 * Runs on mount and whenever branding changes (e.g. live preview in editor).
 */
export function BrandingProvider({ branding, children }: Props) {
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty(BRAND_CSS_VARS.primaryColor, branding.primaryColor);
    root.style.setProperty(BRAND_CSS_VARS.accentColor,  branding.accentColor);
    root.style.setProperty(BRAND_CSS_VARS.bgColor,      branding.bgColor);
    root.style.setProperty(BRAND_CSS_VARS.fontFamily,   branding.fontFamily);
  }, [branding]);

  return <>{children}</>;
}
