import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuSeparator,
  Button,
} from "fleet-dashboard";
import { Pencil, Download, LogOut, Ban } from "lucide-react";

export const Open = () => (
  <div className="flex justify-center py-4">
    <DropdownMenu open modal={false}>
      <DropdownMenuTrigger render={<Button variant="outline">Vehicle actions</Button>} />
      <DropdownMenuContent align="start" className="w-52">
        <DropdownMenuGroup>
          <DropdownMenuLabel>WXY 4821</DropdownMenuLabel>
          <DropdownMenuItem>
            <Pencil className="w-3.5 h-3.5 mr-2" />
            Edit vehicle
          </DropdownMenuItem>
          <DropdownMenuItem>
            <Download className="w-3.5 h-3.5 mr-2" />
            Export transactions
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem>
            <Ban className="w-3.5 h-3.5 mr-2" />
            Suspend card
          </DropdownMenuItem>
          <DropdownMenuItem className="text-[var(--fleet-danger)] focus:text-[var(--fleet-danger)]">
            <LogOut className="w-3.5 h-3.5 mr-2" />
            Unassign driver
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  </div>
);
