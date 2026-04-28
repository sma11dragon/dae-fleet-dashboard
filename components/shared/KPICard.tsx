"use client";

import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { InfoTooltip } from "@/components/shared/InfoTooltip";

interface KPICardProps {
  label: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
  trend?: "up" | "down" | "neutral";
  icon?: React.ReactNode;
  className?: string;
  loading?: boolean;
  tooltip?: string;
}

export function KPICard({ label, value, change, changeLabel, trend, icon, className, loading, tooltip }: KPICardProps) {
  if (loading) {
    return (
      <div className={cn("fleet-card animate-pulse", className)}>
        <div className="h-3 w-20 bg-muted/60 rounded mb-4" />
        <div className="h-7 w-28 bg-muted/60 rounded mb-3" />
        <div className="h-3 w-16 bg-muted/40 rounded" />
      </div>
    );
  }

  const trendColor =
    trend === "up" ? "text-[var(--fleet-success)]" :
    trend === "down" ? "text-[var(--fleet-danger)]" :
    "text-muted-foreground";

  const TrendIcon = trend === "up" ? TrendingUp : trend === "down" ? TrendingDown : Minus;

  return (
    <div className={cn(
      "fleet-card group hover:translate-y-[-1px] transition-transform duration-150",
      className
    )}>
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-1">
          <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.08em]">
            {label}
          </p>
          {tooltip && <InfoTooltip text={tooltip} />}
        </div>
        {icon && (
          <span className="text-muted-foreground/50 group-hover:text-[var(--dae-blue-400)] transition-opacity">
            {icon}
          </span>
        )}
      </div>

      <p className="text-[1.75rem] font-bold text-foreground tabular-nums leading-none mb-2.5 tracking-tight">
        {value}
      </p>

      {(change !== undefined || changeLabel) && (
        <div className={cn("flex items-center gap-1 text-[11px] font-medium", trendColor)}>
          <TrendIcon className="w-3 h-3" />
          <span>
            {change !== undefined ? `${change > 0 ? "+" : ""}${change}%` : ""}
            {changeLabel ? ` ${changeLabel}` : ""}
          </span>
        </div>
      )}
    </div>
  );
}
