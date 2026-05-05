"use client";

import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Globe } from "lucide-react";

const LOCALES = [
  { code: "en", label: "EN", full: "English" },
  { code: "zh", label: "中", full: "中文" },
  { code: "th", label: "ไทย", full: "ภาษาไทย" },
] as const;

type LocaleCode = (typeof LOCALES)[number]["code"];

export function LanguageSwitcher() {
  const currentLocale = useLocale() as LocaleCode;
  const router = useRouter();
  const [open, setOpen] = useState(false);

  function switchLocale(code: LocaleCode) {
    if (code === currentLocale) { setOpen(false); return; }
    document.cookie = `NEXT_LOCALE=${code}; path=/; max-age=31536000; SameSite=Lax`;
    setOpen(false);
    router.refresh();
  }

  const current = LOCALES.find((l) => l.code === currentLocale) ?? LOCALES[0];

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[13px] text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        aria-label="Switch language"
      >
        <Globe className="w-3.5 h-3.5" />
        <span className="font-medium">{current.label}</span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-1 z-20 bg-card border border-border rounded-xl shadow-2xl overflow-hidden min-w-[120px]">
            {LOCALES.map((loc) => (
              <button
                key={loc.code}
                onClick={() => switchLocale(loc.code)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-[13px] transition-colors ${
                  loc.code === currentLocale
                    ? "bg-primary/10 text-primary font-semibold"
                    : "text-foreground hover:bg-muted/50"
                }`}
              >
                <span className="w-5 text-center font-medium">{loc.label}</span>
                <span className="text-muted-foreground">{loc.full}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
