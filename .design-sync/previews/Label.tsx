import { Label, Input } from "fleet-dashboard";

export const Default = () => <Label htmlFor="plate">Vehicle plate</Label>;

export const WithInput = () => (
  <div className="max-w-sm space-y-2">
    <Label htmlFor="odometer">Odometer reading (km)</Label>
    <Input id="odometer" type="number" defaultValue={128450} />
  </div>
);

export const FieldGroup = () => (
  <div className="max-w-sm space-y-4">
    <div className="space-y-2">
      <Label htmlFor="make">Make</Label>
      <Input id="make" defaultValue="Isuzu" />
    </div>
    <div className="space-y-2">
      <Label htmlFor="model">Model</Label>
      <Input id="model" defaultValue="NPR 75" />
    </div>
  </div>
);
