import { DataTable, StatusBadge, Badge } from "fleet-dashboard";

type Vehicle = {
  id: string;
  plate: string;
  spec: string;
  fuel: string;
  status: "active" | "idle" | "maintenance" | "offline";
  driver: string | null;
  spend: string;
};

const vehicles: Vehicle[] = [
  { id: "1", plate: "WXY 4821", spec: "2022 Isuzu NPR 75", fuel: "Diesel", status: "active", driver: "Ahmad bin Ismail", spend: "RM 1,842" },
  { id: "2", plate: "WPD 1190", spec: "2021 Toyota Hilux", fuel: "RON 95", status: "idle", driver: "Nurul Aina", spend: "RM 964" },
  { id: "3", plate: "JHT 7742", spec: "2019 Hino 300", fuel: "Diesel", status: "maintenance", driver: "Lim Wei Sheng", spend: "RM 2,310" },
  { id: "4", plate: "BKV 3055", spec: "2023 Ford Ranger", fuel: "RON 97", status: "offline", driver: null, spend: "RM 0" },
];

const columns = [
  {
    key: "plate",
    header: "Vehicle",
    sortable: true,
    render: (row: Vehicle) => (
      <div>
        <p className="font-mono font-bold text-primary">{row.plate}</p>
        <p className="text-xs text-muted-foreground">{row.spec}</p>
      </div>
    ),
  },
  {
    key: "fuel",
    header: "Fuel",
    render: (row: Vehicle) => (
      <span className="text-xs font-mono font-medium text-foreground bg-muted/40 px-2 py-0.5 rounded">
        {row.fuel}
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    render: (row: Vehicle) => (
      <StatusBadge status={row.status} pulse={row.status === "active"} />
    ),
  },
  {
    key: "driver",
    header: "Driver",
    render: (row: Vehicle) =>
      row.driver ? (
        <span className="text-sm">{row.driver}</span>
      ) : (
        <Badge variant="outline">Unassigned</Badge>
      ),
  },
  {
    key: "spend",
    header: "Spend MTD",
    sortable: true,
    className: "text-right",
    render: (row: Vehicle) => <span className="tabular-nums">{row.spend}</span>,
  },
];

export const Default = () => (
  <DataTable columns={columns} data={vehicles} rowKey={(r) => (r as Vehicle).id} />
);

export const Loading = () => (
  <DataTable columns={columns} data={[]} loading rowKey={(r) => (r as Vehicle).id} />
);

export const Empty = () => (
  <DataTable
    columns={columns}
    data={[]}
    emptyMessage="No vehicles match this filter"
    rowKey={(r) => (r as Vehicle).id}
  />
);
