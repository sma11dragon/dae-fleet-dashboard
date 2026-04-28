"use client";

import { useState } from "react";
import { AlertTriangle, Info, CheckCircle, XCircle, X } from "lucide-react";
import { cn } from "@/lib/utils";

type AlertVariant = "info" | "success" | "warning" | "error";

const config: Record<AlertVariant, { icon: React.ElementType; style: React.CSSProperties; iconColor: string }> = {
  info: {
    icon: Info,
    style: {
      background: "rgba(76,132,255,0.08)",
      border: "1px solid rgba(76,132,255,0.18)",
    },
    iconColor: "var(--dae-blue-400)",
  },
  success: {
    icon: CheckCircle,
    style: {
      background: "rgba(16,185,129,0.08)",
      border: "1px solid rgba(16,185,129,0.18)",
    },
    iconColor: "var(--fleet-success)",
  },
  warning: {
    icon: AlertTriangle,
    style: {
      background: "rgba(245,158,11,0.08)",
      border: "1px solid rgba(245,158,11,0.18)",
    },
    iconColor: "var(--fleet-warning)",
  },
  error: {
    icon: XCircle,
    style: {
      background: "rgba(239,68,68,0.08)",
      border: "1px solid rgba(239,68,68,0.18)",
    },
    iconColor: "var(--fleet-danger)",
  },
};

interface AlertBannerProps {
  variant?: AlertVariant;
  title?: string;
  message: string;
  dismissible?: boolean;
  className?: string;
}

export function AlertBanner({ variant = "info", title, message, dismissible, className }: AlertBannerProps) {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;

  const { icon: Icon, style, iconColor } = config[variant];

  return (
    <div
      className={cn("flex items-start gap-3 rounded-lg px-4 py-3 text-[13px]", className)}
      style={style}
    >
      <Icon className="w-4 h-4 mt-0.5 shrink-0" style={{ color: iconColor }} />
      <div className="flex-1 text-foreground/80">
        {title && <p className="font-semibold mb-0.5 text-foreground">{title}</p>}
        <p>{message}</p>
      </div>
      {dismissible && (
        <button
          onClick={() => setDismissed(true)}
          className="shrink-0 text-muted-foreground hover:text-foreground transition-opacity"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
