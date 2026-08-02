import { StatusBadge } from "fleet-dashboard";

export const VehicleStates = () => (
  <div className="flex flex-wrap items-center gap-2">
    <StatusBadge status="active" pulse />
    <StatusBadge status="idle" />
    <StatusBadge status="maintenance" />
    <StatusBadge status="offline" />
  </div>
);

export const TransactionStates = () => (
  <div className="flex flex-wrap items-center gap-2">
    <StatusBadge status="approved" />
    <StatusBadge status="pending" />
    <StatusBadge status="declined" />
    <StatusBadge status="flagged" />
    <StatusBadge status="suspended" />
  </div>
);

export const InTableRow = () => (
  <div className="flex items-center gap-3 text-sm">
    <span className="font-mono font-semibold text-primary w-24">WXY 4821</span>
    <StatusBadge status="active" pulse />
    <span className="text-muted-foreground">Ahmad bin Ismail</span>
  </div>
);
