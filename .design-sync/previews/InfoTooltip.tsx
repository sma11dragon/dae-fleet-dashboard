import { InfoTooltip } from "fleet-dashboard";

// The popup itself is hover/focus-driven and cannot render statically — these
// cells show the trigger in the positions it actually appears in the product.
export const NextToLabel = () => (
  <div className="flex items-center gap-1">
    <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.08em]">
      Fuel spend MTD
    </p>
    <InfoTooltip text="Total fuel spend across all fleet cards this month." />
  </div>
);

export const InSectionHeader = () => (
  <div className="max-w-md">
    <div className="flex items-center gap-2 mb-3">
      <p className="text-sm font-semibold text-foreground">Vehicle utilisation</p>
      <InfoTooltip text="Share of vehicles with at least one fuel transaction in the period." />
    </div>
    <p className="text-sm text-muted-foreground">34 of 41 vehicles active this month.</p>
  </div>
);

export const Sides = () => (
  <div className="flex items-center gap-6 text-sm">
    <span className="flex items-center gap-1">
      Top <InfoTooltip text="Tooltip anchored above the trigger." side="top" />
    </span>
    <span className="flex items-center gap-1">
      Bottom <InfoTooltip text="Tooltip anchored below the trigger." side="bottom" />
    </span>
    <span className="flex items-center gap-1">
      Left <InfoTooltip text="Tooltip anchored to the left." side="left" />
    </span>
    <span className="flex items-center gap-1">
      Right <InfoTooltip text="Tooltip anchored to the right." side="right" />
    </span>
  </div>
);
