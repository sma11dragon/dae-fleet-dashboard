import {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableRow,
  TableHead,
  TableCell,
  TableCaption,
  StatusBadge,
} from "fleet-dashboard";

const rows = [
  { plate: "WXY 4821", driver: "Ahmad bin Ismail", fuel: "Diesel", litres: 62.4, amount: "RM 186.60", status: "active" as const },
  { plate: "WPD 1190", driver: "Nurul Aina", fuel: "RON 95", litres: 38.1, amount: "RM 78.30", status: "idle" as const },
  { plate: "JHT 7742", driver: "Lim Wei Sheng", fuel: "Diesel", litres: 71.0, amount: "RM 212.40", status: "maintenance" as const },
  { plate: "BKV 3055", driver: "Unassigned", fuel: "RON 97", litres: 45.5, amount: "RM 138.10", status: "offline" as const },
];

export const Default = () => (
  <Table>
    <TableHeader>
      <TableRow>
        <TableHead>Plate</TableHead>
        <TableHead>Driver</TableHead>
        <TableHead>Fuel</TableHead>
        <TableHead className="text-right">Litres</TableHead>
        <TableHead className="text-right">Amount</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {rows.map((r) => (
        <TableRow key={r.plate}>
          <TableCell className="font-mono font-semibold text-primary">{r.plate}</TableCell>
          <TableCell>{r.driver}</TableCell>
          <TableCell>{r.fuel}</TableCell>
          <TableCell className="text-right tabular-nums">{r.litres.toFixed(1)}</TableCell>
          <TableCell className="text-right tabular-nums">{r.amount}</TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
);

export const WithStatusAndFooter = () => (
  <Table>
    <TableCaption>Fuel transactions — January 2026</TableCaption>
    <TableHeader>
      <TableRow>
        <TableHead>Plate</TableHead>
        <TableHead>Status</TableHead>
        <TableHead className="text-right">Amount</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {rows.map((r) => (
        <TableRow key={r.plate}>
          <TableCell className="font-mono font-semibold text-primary">{r.plate}</TableCell>
          <TableCell>
            <StatusBadge status={r.status} pulse={r.status === "active"} />
          </TableCell>
          <TableCell className="text-right tabular-nums">{r.amount}</TableCell>
        </TableRow>
      ))}
    </TableBody>
    <TableFooter>
      <TableRow>
        <TableCell colSpan={2}>Total</TableCell>
        <TableCell className="text-right tabular-nums">RM 615.40</TableCell>
      </TableRow>
    </TableFooter>
  </Table>
);
