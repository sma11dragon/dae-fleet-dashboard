import { Badge } from "fleet-dashboard";
import { Fuel, ShieldCheck } from "lucide-react";

export const Variants = () => (
  <div className="flex flex-wrap items-center gap-2">
    <Badge>Diesel</Badge>
    <Badge variant="secondary">Petrol 95</Badge>
    <Badge variant="outline">Fleet card</Badge>
    <Badge variant="ghost">Draft</Badge>
    <Badge variant="destructive">Over limit</Badge>
    <Badge variant="link">Details</Badge>
  </div>
);

export const WithIcon = () => (
  <div className="flex flex-wrap items-center gap-2">
    <Badge>
      <Fuel className="w-3 h-3" />
      Subsidised
    </Badge>
    <Badge variant="secondary">
      <ShieldCheck className="w-3 h-3" />
      Verified
    </Badge>
  </div>
);

export const InContext = () => (
  <div className="flex items-center gap-2 text-sm">
    <span className="font-mono font-bold text-primary">WXY 4821</span>
    <Badge variant="secondary">Isuzu NPR</Badge>
    <Badge variant="outline">Kuala Lumpur</Badge>
  </div>
);
