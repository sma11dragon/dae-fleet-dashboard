"use client";

import { useState } from "react";
import { CircleHelp } from "lucide-react";

interface InfoTooltipProps {
  text: string;
  side?: "top" | "bottom" | "left" | "right";
}

export function InfoTooltip({ text, side = "top" }: InfoTooltipProps) {
  const [open, setOpen] = useState(false);
  const [rect, setRect] = useState<DOMRect | null>(null);

  function getStyle(): React.CSSProperties {
    if (!rect) return {};
    const gap = 8;
    if (side === "bottom") return { top: rect.bottom + gap, left: rect.left + rect.width / 2, transform: "translateX(-50%)" };
    if (side === "left")   return { top: rect.top + rect.height / 2, right: window.innerWidth - rect.left + gap, transform: "translateY(-50%)" };
    if (side === "right")  return { top: rect.top + rect.height / 2, left: rect.right + gap, transform: "translateY(-50%)" };
    return { bottom: window.innerHeight - rect.top + gap, left: rect.left + rect.width / 2, transform: "translateX(-50%)" };
  }

  return (
    <span className="relative inline-flex">
      <button
        type="button"
        className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full text-muted-foreground/40 hover:text-muted-foreground transition-colors cursor-help shrink-0 outline-none"
        aria-label="More information"
        onMouseEnter={(e) => { setRect(e.currentTarget.getBoundingClientRect()); setOpen(true); }}
        onMouseLeave={() => setOpen(false)}
        onFocus={(e)  => { setRect(e.currentTarget.getBoundingClientRect()); setOpen(true); }}
        onBlur={() => setOpen(false)}
      >
        <CircleHelp className="w-3.5 h-3.5" />
      </button>

      {open && rect && (
        <div
          className="fixed z-[9999] w-44 rounded-lg px-2.5 py-1.5 text-[11px] leading-snug break-words pointer-events-none text-white/90 normal-case tracking-normal font-normal"
          style={{
            background: "var(--dae-surface-2)",
            border: "1px solid var(--dae-border-dark)",
            boxShadow: "var(--shadow-elevated)",
            ...getStyle(),
          }}
        >
          {text}
        </div>
      )}
    </span>
  );
}
