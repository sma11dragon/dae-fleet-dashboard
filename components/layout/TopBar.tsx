"use client";

import { useTheme } from "next-themes";
import { signOut } from "next-auth/react";
import { Sun, Moon, LogOut, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { cn } from "@/lib/utils";

interface TopBarProps {
  userName?: string;
  userRole?: string;
  onLogoUpload?: (file: File) => void;
  className?: string;
}

export function TopBar({ userName, userRole, onLogoUpload, className }: TopBarProps) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const t = useTranslations("common");
  const tRoles = useTranslations("roles");
  useEffect(() => setMounted(true), []);

  function handleLogoInput(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file && onLogoUpload) onLogoUpload(file);
  }

  const initials = userName
    ? userName.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()
    : "U";

  return (
    <header className={cn(
      "flex items-center justify-between h-[60px] px-6 shrink-0",
      "border-b border-border/50",
      "bg-card/95 backdrop-blur-sm",
      className
    )}>
      {/* Left slot */}
      <div className="flex items-center gap-3" />

      <div className="flex items-center gap-1.5">
        {/* Logo upload (shown to admins) */}
        {onLogoUpload && (
          <label className="cursor-pointer inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg text-xs text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-opacity">
            <input type="file" accept="image/*" className="hidden" onChange={handleLogoInput} />
            <Upload className="w-3.5 h-3.5" />
            {t("uploadLogo")}
          </label>
        )}

        {/* Language switcher */}
        <LanguageSwitcher />

        {/* Theme toggle */}
        {mounted && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="w-8 h-8 text-muted-foreground hover:text-foreground"
            aria-label={t("toggleTheme")}
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </Button>
        )}

        {/* Divider */}
        <span className="w-px h-5 bg-border mx-1" />

        {/* User menu */}
        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-2 h-8 px-2 rounded-lg hover:bg-muted/60 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
            <Avatar className="w-6 h-6">
              <AvatarFallback className="text-[10px] font-semibold bg-[var(--dae-blue-900)] text-white">
                {initials}
              </AvatarFallback>
            </Avatar>
            {userName && (
              <span className="text-[13px] text-foreground/80 hidden sm:block">{userName}</span>
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="font-medium text-[13px]">
                {userName ?? "User"}
              </DropdownMenuLabel>
              {userRole && (
                <DropdownMenuLabel className="font-normal text-xs text-muted-foreground -mt-1 pb-1">
                  {tRoles(userRole as Parameters<typeof tRoles>[0]) ?? userRole}
                </DropdownMenuLabel>
              )}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                className="text-[var(--fleet-danger)] focus:text-[var(--fleet-danger)] cursor-pointer text-[13px]"
                onClick={() => signOut({ callbackUrl: "/login" })}
              >
                <LogOut className="w-3.5 h-3.5 mr-2" />
                {t("signOut")}
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
