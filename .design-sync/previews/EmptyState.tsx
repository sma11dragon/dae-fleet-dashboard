import { EmptyState, Button } from "fleet-dashboard";
import { Truck, Receipt } from "lucide-react";

export const Default = () => <EmptyState message="No vehicles found" />;

export const WithIcon = () => (
  <EmptyState icon={<Truck className="w-12 h-12" />} message="No vehicles match this filter" />
);

export const WithAction = () => (
  <EmptyState
    icon={<Receipt className="w-12 h-12" />}
    message="No fuel transactions in this period"
    action={<Button size="sm">Import transactions</Button>}
  />
);
