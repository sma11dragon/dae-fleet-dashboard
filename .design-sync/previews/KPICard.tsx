import { KPICard } from "fleet-dashboard";
import { Wallet, Truck, Users, BadgePercent } from "lucide-react";

export const KpiRow = () => (
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
    <KPICard
      label="Fuel spend MTD"
      value="RM 48,320"
      change={12.4}
      trend="up"
      icon={<Wallet className="w-4 h-4" />}
      tooltip="Total fuel spend across all fleet cards this month."
    />
    <KPICard
      label="Active vehicles"
      value={34}
      changeLabel="of 41 registered"
      trend="neutral"
      icon={<Truck className="w-4 h-4" />}
    />
    <KPICard
      label="Drivers"
      value={41}
      changeLabel="6 added this month"
      trend="up"
      icon={<Users className="w-4 h-4" />}
    />
    <KPICard
      label="Subsidy claimed"
      value="RM 7,915"
      change={-3.2}
      trend="down"
      icon={<BadgePercent className="w-4 h-4" />}
      tooltip="Government fuel subsidy recognised for the current period."
    />
  </div>
);

export const Trends = () => (
  <div className="grid grid-cols-3 gap-4">
    <KPICard label="Spend" value="RM 48,320" change={12.4} trend="up" />
    <KPICard label="Litres" value="14,208" change={-4.1} trend="down" />
    <KPICard label="Cards" value={12} changeLabel="unchanged" trend="neutral" />
  </div>
);

export const Loading = () => (
  <div className="grid grid-cols-2 gap-4">
    <KPICard loading label="Fuel spend MTD" value="—" />
    <KPICard loading label="Active vehicles" value="—" />
  </div>
);
