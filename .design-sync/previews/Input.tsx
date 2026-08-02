import { Input, Label, Button } from "fleet-dashboard";

export const Default = () => (
  <div className="max-w-sm">
    <Input placeholder="Search vehicles, drivers or plates…" />
  </div>
);

export const WithLabel = () => (
  <div className="max-w-sm space-y-2">
    <Label htmlFor="plate">Vehicle plate</Label>
    <Input id="plate" defaultValue="WXY 4821" />
  </div>
);

export const Types = () => (
  <div className="max-w-sm space-y-3">
    <Input type="email" placeholder="driver@company.com.my" />
    <Input type="number" placeholder="Tank capacity (L)" />
    <Input type="date" defaultValue="2026-01-15" />
    <Input type="password" defaultValue="fleetcard" />
  </div>
);

export const States = () => (
  <div className="max-w-sm space-y-3">
    <Input placeholder="Default" />
    <Input placeholder="Disabled" disabled />
    <Input defaultValue="Read only — WXY 4821" readOnly />
  </div>
);

export const InForm = () => (
  <form className="max-w-sm space-y-4" onSubmit={(e) => e.preventDefault()}>
    <div className="space-y-2">
      <Label htmlFor="driver">Driver name</Label>
      <Input id="driver" placeholder="Ahmad bin Ismail" />
    </div>
    <div className="space-y-2">
      <Label htmlFor="limit">Monthly limit (RM)</Label>
      <Input id="limit" type="number" defaultValue={1500} />
    </div>
    <Button type="submit">Save driver</Button>
  </form>
);
