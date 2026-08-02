import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectGroup,
  SelectLabel,
  SelectItem,
  Label,
} from "fleet-dashboard";

// `items` maps stored values to display labels — without it SelectValue renders
// the raw value ("diesel") instead of the label.
const FUEL_ITEMS = {
  diesel: "Diesel",
  ron95: "Petrol RON 95",
  ron97: "Petrol RON 97",
  ev: "Electric",
};

const DRIVER_ITEMS = {
  ahmad: "Ahmad bin Ismail",
  nurul: "Nurul Aina",
  siew: "Siew Loong Chan",
};

export const Default = () => (
  <Select items={FUEL_ITEMS} defaultValue="diesel">
    <SelectTrigger className="w-56">
      <SelectValue placeholder="Select fuel type" />
    </SelectTrigger>
    <SelectContent>
      <SelectGroup>
        <SelectLabel>Fuel type</SelectLabel>
        {Object.entries(FUEL_ITEMS).map(([value, label]) => (
          <SelectItem key={value} value={value}>
            {label}
          </SelectItem>
        ))}
      </SelectGroup>
    </SelectContent>
  </Select>
);

export const WithLabel = () => (
  <div className="space-y-2">
    <Label htmlFor="fuel">Fuel type</Label>
    <Select items={FUEL_ITEMS} defaultValue="ron95">
      <SelectTrigger className="w-56" id="fuel">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {Object.entries(FUEL_ITEMS).map(([value, label]) => (
          <SelectItem key={value} value={value}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  </div>
);

export const Placeholder = () => (
  <Select items={DRIVER_ITEMS}>
    <SelectTrigger className="w-56">
      <SelectValue placeholder="Assign a driver…" />
    </SelectTrigger>
    <SelectContent>
      {Object.entries(DRIVER_ITEMS).map(([value, label]) => (
        <SelectItem key={value} value={value}>
          {label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);

export const Disabled = () => (
  <Select items={FUEL_ITEMS} defaultValue="diesel" disabled>
    <SelectTrigger className="w-56">
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      <SelectItem value="diesel">Diesel</SelectItem>
    </SelectContent>
  </Select>
);
