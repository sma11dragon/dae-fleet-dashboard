"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

type StatusVariant = "active" | "idle" | "maintenance" | "offline" | "approved" | "pending" | "declined" | "flagged" | "suspended";

const variants: Record<StatusVariant, string> = {
  active:      "bg-[var(--fleet-success)]/12 text-[var(--fleet-success)] border-[var(--fleet-success)]/20",
  idle:        "bg-[var(--dae-blue-400)]/10 text-[var(--dae-blue-400)] border-[var(--dae-blue-400)]/20",
  maintenance: "bg-[var(--fleet-warning)]/12 text-[var(--fleet-warning)] border-[var(--fleet-warning)]/20",
  offline:     "bg-[var(--fleet-muted)]/12 text-[var(--fleet-muted)] border-[var(--fleet-muted)]/20",
  approved:    "bg-[var(--fleet-success)]/12 text-[var(--fleet-success)] border-[var(--fleet-success)]/20",
  pending:     "bg-[var(--fleet-warning)]/12 text-[var(--fleet-warning)] border-[var(--fleet-warning)]/20",
  declined:    "bg-[var(--fleet-danger)]/12 text-[var(--fleet-danger)] border-[var(--fleet-danger)]/20",
  flagged:     "bg-[var(--fleet-warning)]/12 text-[var(--fleet-warning)] border-[var(--fleet-warning)]/20",
  suspended:   "bg-[var(--fleet-danger)]/12 text-[var(--fleet-danger)] border-[var(--fleet-danger)]/20",
};

const dots: Record<StatusVariant, string> = {
  active:      "bg-[var(--fleet-success)]",
  idle:        "bg-[var(--dae-blue-400)]",
  maintenance: "bg-[var(--fleet-warning)]",
  offline:     "bg-[var(--fleet-muted)]",
  approved:    "bg-[var(--fleet-success)]",
  pending:     "bg-[var(--fleet-warning)]",
  declined:    "bg-[var(--fleet-danger)]",
  flagged:     "bg-[var(--fleet-warning)]",
  suspended:   "bg-[var(--fleet-danger)]",
};

interface StatusBadgeProps {
  status: StatusVariant;
  pulse?: boolean;
  className?: string;
}

export function StatusBadge({ status, pulse, className }: StatusBadgeProps) {
  const t = useTranslations("status");
  return (
    <span className={cn(
      "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[11px] font-medium",
      variants[status],
      className
    )}>
      <span className={cn(
        "w-1.5 h-1.5 rounded-full shrink-0",
        dots[status],
        pulse && status === "active" && "animate-pulse"
      )} />
      {t(status)}
    </span>
  );
}
