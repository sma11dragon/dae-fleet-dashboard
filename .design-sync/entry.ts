// Bundle entry for design-sync (`--entry .design-sync/entry.ts`).
//
// fleet-dashboard is a Next.js app, not a published package, so there is no
// dist/ to bundle. This file is the stand-in: it re-exports exactly the
// components that belong to the design system — the shadcn/base-ui primitives,
// the shared patterns, and the app chrome — and leaves out domain-specific
// screens (fleet/, maps/, trd/) whose dependencies (Leaflet, Mermaid) don't
// belong in a design-system bundle.
//
// Everything exported here lands on `window.FleetDashboard.*`.

// ── Primitives (components/ui) ────────────────────────────────────────────
export * from "../components/ui/avatar";
export * from "../components/ui/badge";
export * from "../components/ui/button";
export * from "../components/ui/card";
export * from "../components/ui/dialog";
export * from "../components/ui/dropdown-menu";
export * from "../components/ui/input";
export * from "../components/ui/label";
export * from "../components/ui/select";
export * from "../components/ui/separator";
export * from "../components/ui/sheet";
export * from "../components/ui/table";
export * from "../components/ui/tooltip";

// ── Patterns (components/shared) ──────────────────────────────────────────
export * from "../components/shared/AlertBanner";
export * from "../components/shared/AppleToggle";
export * from "../components/shared/BrandingProvider";
export * from "../components/shared/DataTable";
export * from "../components/shared/EmptyState";
export * from "../components/shared/InfoTooltip";
export * from "../components/shared/KPICard";
export * from "../components/shared/LoadingSkeleton";
export * from "../components/shared/RoleBadge";
export * from "../components/shared/StatusBadge";
export * from "../components/shared/ThemeProvider";

// ── Layout (components/layout) ────────────────────────────────────────────
export * from "../components/layout/BrandingEditor";
export * from "../components/layout/LanguageSwitcher";
export * from "../components/layout/SidebarNav";
export * from "../components/layout/TopBar";

// ── Utilities the components' own APIs expose ─────────────────────────────
export { cn } from "../lib/utils";

// ── Preview-only context (not part of the shipped app) ────────────────────
export { PreviewProvider } from "./preview-provider";
export { PreviewRouteProvider } from "./shims/next-navigation";
