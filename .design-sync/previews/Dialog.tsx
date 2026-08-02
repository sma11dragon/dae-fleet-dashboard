import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Button,
  Input,
  Label,
} from "fleet-dashboard";

export const Open = () => (
  <Dialog open modal={false}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Suspend fleet card</DialogTitle>
        <DialogDescription>
          Card •••• 4821 assigned to Ahmad bin Ismail will stop working immediately.
          Pending transactions still settle.
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-2">
        <Label htmlFor="reason">Reason</Label>
        <Input id="reason" placeholder="e.g. vehicle off-road for service" />
      </div>
      <DialogFooter className="flex justify-end gap-2">
        <Button variant="outline">Cancel</Button>
        <Button variant="destructive">Suspend card</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);
