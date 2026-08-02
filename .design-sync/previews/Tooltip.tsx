import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
  Button,
} from "fleet-dashboard";
import { Fuel } from "lucide-react";

export const Open = () => (
  <TooltipProvider>
    <div className="flex items-center justify-center py-12">
      <Tooltip open>
        <TooltipTrigger
          render={
            <Button variant="outline">
              <Fuel className="w-4 h-4" />
              Fuel level
            </Button>
          }
        />
        <TooltipContent side="top">
          Last refuel: 14 Jan 2026, 62 L at Petronas Jalan Ampang
        </TooltipContent>
      </Tooltip>
    </div>
  </TooltipProvider>
);
