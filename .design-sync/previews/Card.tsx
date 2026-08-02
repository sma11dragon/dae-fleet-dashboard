import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardAction,
  CardContent,
  CardFooter,
  Button,
  Badge,
} from "fleet-dashboard";

export const Default = () => (
  <Card className="max-w-sm">
    <CardHeader>
      <CardTitle>Monthly fuel spend</CardTitle>
      <CardDescription>1 – 31 January 2026</CardDescription>
    </CardHeader>
    <CardContent>
      <p className="text-3xl font-bold tabular-nums tracking-tight">RM 48,320</p>
      <p className="text-xs text-muted-foreground mt-1">Across 34 vehicles</p>
    </CardContent>
  </Card>
);

export const WithAction = () => (
  <Card className="max-w-sm">
    <CardHeader>
      <CardTitle>Fuel policy</CardTitle>
      <CardDescription>Applies to all fleet cards</CardDescription>
      <CardAction>
        <Badge variant="secondary">Active</Badge>
      </CardAction>
    </CardHeader>
    <CardContent>
      <p className="text-sm text-muted-foreground">
        Diesel only, RM 400 per transaction, 06:00 – 20:00 on weekdays.
      </p>
    </CardContent>
    <CardFooter className="gap-2">
      <Button size="sm">Edit rule</Button>
      <Button size="sm" variant="ghost">
        View history
      </Button>
    </CardFooter>
  </Card>
);

export const Compact = () => (
  <Card size="sm" className="max-w-xs">
    <CardHeader>
      <CardTitle>Wallet balance</CardTitle>
    </CardHeader>
    <CardContent>
      <p className="text-2xl font-bold tabular-nums">RM 12,750</p>
    </CardContent>
  </Card>
);
