import { useState } from "react";
import { AppleToggle } from "fleet-dashboard";

export const States = () => (
  <div className="flex items-center gap-6">
    <AppleToggle on onToggle={() => {}} />
    <AppleToggle on={false} onToggle={() => {}} />
    <AppleToggle on disabled onToggle={() => {}} />
    <AppleToggle on={false} disabled onToggle={() => {}} />
  </div>
);

export const Sizes = () => (
  <div className="flex items-center gap-6">
    <AppleToggle size="sm" on onToggle={() => {}} />
    <AppleToggle size="md" on onToggle={() => {}} />
  </div>
);

export const InSettingsRow = () => {
  const [on, setOn] = useState(true);
  return (
    <div className="max-w-md space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">Block weekend fuelling</p>
          <p className="text-xs text-muted-foreground">
            Decline transactions on Saturday and Sunday
          </p>
        </div>
        <AppleToggle on={on} onToggle={() => setOn((v) => !v)} />
      </div>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">Require odometer reading</p>
          <p className="text-xs text-muted-foreground">Driver must enter km at the pump</p>
        </div>
        <AppleToggle on={false} onToggle={() => {}} />
      </div>
    </div>
  );
};
