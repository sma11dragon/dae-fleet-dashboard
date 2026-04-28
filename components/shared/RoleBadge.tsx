"use client";

import { useTranslations } from "next-intl";
import { ShieldCheck, Users } from "lucide-react";

export function RoleBadge({ isPrimary }: { isPrimary: boolean }) {
  const t = useTranslations("roles");
  if (isPrimary) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-400 border border-blue-500/40 w-fit">
        <ShieldCheck className="w-3 h-3" />
        {t("primary")}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-muted/40 text-muted-foreground border border-border w-fit">
      <Users className="w-3 h-3" />
      {t("secondary")}
    </span>
  );
}
