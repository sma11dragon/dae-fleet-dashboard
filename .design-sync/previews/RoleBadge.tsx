import { RoleBadge } from "fleet-dashboard";

export const Both = () => (
  <div className="flex items-center gap-3">
    <RoleBadge isPrimary />
    <RoleBadge isPrimary={false} />
  </div>
);

export const InDriverList = () => (
  <div className="space-y-2 text-sm">
    <div className="flex items-center gap-3">
      <span className="w-40">Ahmad bin Ismail</span>
      <RoleBadge isPrimary />
    </div>
    <div className="flex items-center gap-3">
      <span className="w-40">Nurul Aina</span>
      <RoleBadge isPrimary={false} />
    </div>
  </div>
);
