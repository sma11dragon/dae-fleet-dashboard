import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
  Button,
  Separator,
  StatusBadge,
} from "fleet-dashboard";

export const Open = () => (
  <Sheet open modal={false}>
    <SheetContent side="right">
      <SheetHeader>
        <SheetTitle>WXY 4821</SheetTitle>
        <SheetDescription>Isuzu NPR 75 · 2022 · Kuala Lumpur</SheetDescription>
      </SheetHeader>
      <div className="px-4 space-y-4 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Status</span>
          <StatusBadge status="active" pulse />
        </div>
        <Separator />
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Driver</span>
          <span>Ahmad bin Ismail</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Odometer</span>
          <span className="tabular-nums">128,450 km</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Spend MTD</span>
          <span className="tabular-nums">RM 1,842</span>
        </div>
      </div>
      <SheetFooter>
        <Button className="w-full">Open vehicle record</Button>
      </SheetFooter>
    </SheetContent>
  </Sheet>
);
