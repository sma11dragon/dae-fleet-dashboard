"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, Truck, Users, Receipt, BarChart3,
  Wallet, ShieldCheck, TrendingUp, Plug, Bot, Settings, ChevronLeft, ChevronRight, Bell, Shield, BookOpen
} from "lucide-react";
import { useState, useEffect } from "react";
import type { Role } from "@/types";

interface NavItem {
  key: string;
  href: string;
  icon: React.ElementType;
  roles: Role[];
  exact?: boolean;
}

const navItems: NavItem[] = [
  { key: "dashboard",    href: "/fleet",              icon: LayoutDashboard, roles: ["FLEET_ADMIN", "FLEET_MANAGER"], exact: true },
  { key: "vehicles",     href: "/fleet/vehicles",     icon: Truck,           roles: ["FLEET_ADMIN", "FLEET_MANAGER"] },
  { key: "drivers",      href: "/fleet/drivers",      icon: Users,           roles: ["FLEET_ADMIN", "FLEET_MANAGER"] },
  { key: "transactions", href: "/fleet/transactions", icon: Receipt,         roles: ["FLEET_ADMIN", "FLEET_MANAGER"] },
  { key: "reports",      href: "/fleet/reports",      icon: BarChart3,       roles: ["FLEET_ADMIN", "FLEET_MANAGER"] },
  { key: "wallet",       href: "/fleet/wallet",       icon: Wallet,          roles: ["FLEET_ADMIN"] },
  { key: "subsidies",    href: "/fleet/subsidies",    icon: ShieldCheck,     roles: ["FLEET_ADMIN"] },
  { key: "benchmarks",   href: "/fleet/benchmarks",   icon: TrendingUp,      roles: ["FLEET_ADMIN"] },
  { key: "rules",        href: "/fleet/rules",        icon: Shield,          roles: ["FLEET_ADMIN", "FLEET_MANAGER"] },
  { key: "askDAE",       href: "/fleet/ai",           icon: Bot,             roles: ["FLEET_ADMIN", "FLEET_MANAGER"] },
  { key: "alerts",       href: "/fleet/alerts",       icon: Bell,            roles: ["FLEET_ADMIN", "FLEET_MANAGER"] },
  { key: "integrations", href: "/fleet/integrations", icon: Plug,            roles: ["FLEET_ADMIN"] },
  { key: "superAdmin",   href: "/super/dashboard",    icon: Settings,        roles: ["SUPER_ADMIN"] },
  { key: "trd",          href: "/trd",                icon: BookOpen,        roles: ["SUPER_ADMIN", "FLEET_ADMIN"], exact: true },
  { key: "companyAdmin", href: "/company/dashboard",  icon: BarChart3,       roles: ["COMPANY_ADMIN"] },
];

interface SidebarNavProps {
  role: Role;
  companyLogo?: string | null;
  companyName?: string;
}

export function SidebarNav({ role, companyLogo, companyName }: SidebarNavProps) {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const tCommon = useTranslations("common");
  const [collapsed, setCollapsed] = useState(true);
  const [alertCount, setAlertCount] = useState(0);

  useEffect(() => {
    if (!["FLEET_ADMIN", "FLEET_MANAGER"].includes(role)) return;
    fetch("/api/fleet/alerts?acknowledged=false&limit=1")
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (d?.total) setAlertCount(d.total); })
      .catch(() => {});
  }, [role]);

  const visible = navItems.filter(item => item.roles.includes(role));

  return (
    <aside
      className={cn(
        "flex flex-col h-full transition-[width] duration-200 rounded-2xl shrink-0 border border-white/10",
        collapsed ? "w-14" : "w-56"
      )}
      style={{ background: "var(--dae-nav)" }}
    >
      {/* Logo area */}
      <div className={cn(
        "flex items-center gap-3 bg-white rounded-xl mx-2 mt-2 mb-1 min-h-[56px]",
        collapsed ? "justify-center px-2 py-2" : "px-3 py-2"
      )}>
        <div className={cn("relative shrink-0", collapsed ? "w-10 h-10" : "w-11 h-11")}>
          <Image
            src={companyLogo ?? "/logos/dae-logo-full.png"}
            alt={companyName ?? "DAE"}
            fill
            className="object-contain"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = "/logos/dae-logo-full.png";
            }}
          />
        </div>
        {!collapsed && (
          <div className="overflow-hidden min-w-0">
            <p className="text-sm font-semibold text-slate-800 tracking-tight truncate">
              {companyName ?? "DAE"}
            </p>
            <p className="text-[11px] text-slate-400 tracking-wide">{t("fleetDashboard")}</p>
          </div>
        )}
      </div>

      {/* Nav links */}
      <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto">
        {visible.map(item => {
          const label = t(item.key as Parameters<typeof t>[0]);
          const active = pathname === item.href || (!item.exact && pathname.startsWith(item.href + "/"));
          return (
            <Link
              key={item.href}
              href={item.href}
              title={collapsed ? label : undefined}
              className={cn(
                "relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] transition-all duration-150",
                active
                  ? "text-white font-semibold"
                  : "text-white/55 hover:text-white/90",
                collapsed && "justify-center px-2"
              )}
            >
              {active && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-r-full bg-white" />
              )}
              {active && (
                <span className="absolute inset-0 rounded-xl bg-white/15" />
              )}

              <div className="relative z-10 w-4 h-4 shrink-0">
                <item.icon className={cn("w-4 h-4", active ? "text-white" : "text-white/55")} />
                {item.key === "alerts" && alertCount > 0 && collapsed && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[14px] h-[14px] px-px bg-[var(--fleet-danger)] text-white text-[8px] font-bold rounded-full flex items-center justify-center leading-none">
                    {alertCount > 99 ? "99+" : alertCount}
                  </span>
                )}
              </div>
              {!collapsed && <span className="relative z-10 flex-1">{label}</span>}
              {!collapsed && item.key === "alerts" && alertCount > 0 && (
                <span className="relative z-10 ml-auto min-w-[20px] h-5 px-1 bg-[var(--fleet-danger)] text-white text-[10px] font-bold rounded-full flex items-center justify-center leading-none">
                  {alertCount > 99 ? "99+" : alertCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Collapse toggle */}
      <button
        onClick={() => setCollapsed(c => !c)}
        className="flex items-center justify-center gap-2 px-4 py-3 border-t border-white/15 text-[11px] text-white/35 hover:text-white/70 transition-colors"
      >
        {collapsed
          ? <ChevronRight className="w-3.5 h-3.5" />
          : <><ChevronLeft className="w-3.5 h-3.5" /><span>{tCommon("collapse")}</span></>
        }
      </button>
    </aside>
  );
}
