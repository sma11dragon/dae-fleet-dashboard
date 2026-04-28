"use client";

interface AppleToggleProps {
  on: boolean;
  onToggle: () => void;
  disabled?: boolean;
  size?: "sm" | "md";
}

export function AppleToggle({ on, onToggle, disabled, size = "md" }: AppleToggleProps) {
  const track = size === "sm"
    ? "h-5 w-9"
    : "h-6 w-11";
  const knob = size === "sm"
    ? "h-4 w-4"
    : "h-5 w-5";
  const translate = size === "sm"
    ? (on ? "translate-x-4" : "translate-x-0.5")
    : (on ? "translate-x-5" : "translate-x-0.5");

  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onToggle}
      disabled={disabled}
      title={on ? "Turn off" : "Turn on"}
      className={[
        "relative inline-flex shrink-0 cursor-pointer items-center rounded-full",
        "border-2 transition-colors duration-200 ease-in-out",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-500 focus-visible:ring-offset-1",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        track,
        on
          ? "bg-green-500 border-green-600"
          : "bg-slate-300 border-slate-400 dark:bg-slate-600 dark:border-slate-500",
      ].join(" ")}
    >
      <span
        className={[
          "pointer-events-none inline-block rounded-full bg-white shadow-md",
          "ring-0 transition-transform duration-200 ease-in-out",
          knob,
          translate,
        ].join(" ")}
      />
    </button>
  );
}
