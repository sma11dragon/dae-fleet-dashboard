import { Separator } from "fleet-dashboard";

export const Horizontal = () => (
  <div className="max-w-sm">
    <div className="space-y-1">
      <p className="text-sm font-semibold">Fleet settings</p>
      <p className="text-xs text-muted-foreground">Cards, limits and approvals</p>
    </div>
    <Separator className="my-4" />
    <p className="text-sm text-muted-foreground">34 vehicles · 41 drivers · 12 fleet cards</p>
  </div>
);

export const Vertical = () => (
  <div className="flex h-8 items-center gap-4 text-sm">
    <span>Vehicles</span>
    <Separator orientation="vertical" />
    <span>Drivers</span>
    <Separator orientation="vertical" />
    <span>Transactions</span>
  </div>
);
