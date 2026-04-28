export type Role = "SUPER_ADMIN" | "COMPANY_ADMIN" | "FLEET_ADMIN" | "FLEET_MANAGER" | "DRIVER";

export type VehicleStatus = "active" | "idle" | "maintenance" | "offline";

export type TransactionStatus = "approved" | "pending" | "declined" | "flagged";

export interface Company {
  id: string;
  name: string;
  logo_url?: string;
  type: "fuel_company" | "fleet_company";
  status: "active" | "suspended";
  created_at: string;
}

export interface Vehicle {
  id: string;
  plate: string;
  make: string;
  model: string;
  year: number;
  status: VehicleStatus;
  fuel_level?: number;
  odometer?: number;
  driver_id?: string;
  fleet_company_id: string;
}

export interface Driver {
  id: string;
  name: string;
  ic_number: string;
  phone: string;
  email?: string;
  status: "active" | "inactive";
  fleet_company_id: string;
  daily_limit_myr: number;
  daily_limit_liters: number;
  benchmark_score?: number;
}

export interface Transaction {
  id: string;
  vehicle_id: string;
  driver_id: string;
  station_id: string;
  fuel_type: string;
  liters: number;
  unit_price_myr: number;
  total_myr: number;
  subsidy_eligible: boolean;
  subsidy_amount_myr?: number;
  status: TransactionStatus;
  created_at: string;
  odometer?: number;
}

export interface KPIData {
  label: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
  trend?: "up" | "down" | "neutral";
  icon?: string;
}

export interface WalletAccount {
  id: string;
  fleet_company_id: string;
  balance_myr: number;
  credit_limit_myr: number;
  last_topup_at?: string;
}
