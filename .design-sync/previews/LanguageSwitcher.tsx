import { LanguageSwitcher } from "fleet-dashboard";

// The locale list opens on click; statically this shows the resting trigger,
// which is how it appears in the TopBar. Locales: EN / 中 / ไทย.
export const Default = () => (
  <div className="flex justify-center py-2">
    <LanguageSwitcher />
  </div>
);

export const InTopBarContext = () => (
  <div className="flex items-center justify-end gap-1.5 h-[60px] px-6 border-b border-border/50 bg-card/95">
    <LanguageSwitcher />
    <span className="w-px h-5 bg-border mx-1" />
    <span className="text-[13px] text-foreground/80">Siew Loong Chan</span>
  </div>
);
