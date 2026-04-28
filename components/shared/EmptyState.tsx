"use client";

import { useTranslations } from "next-intl";
import { Inbox } from "lucide-react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  message?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({ message, icon, action, className }: EmptyStateProps) {
  const t = useTranslations("common");
  return (
    <div className={cn("flex flex-col items-center justify-center py-16 text-center", className)}>
      <div className="text-muted-foreground/40 mb-4">
        {icon ?? <Inbox className="w-12 h-12" />}
      </div>
      <p className="text-sm text-muted-foreground mb-4">{message ?? t("noDataSimple")}</p>
      {action}
    </div>
  );
}
