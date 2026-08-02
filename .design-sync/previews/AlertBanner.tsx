import { AlertBanner } from "fleet-dashboard";

export const Variants = () => (
  <div className="space-y-3 max-w-2xl">
    <AlertBanner
      variant="info"
      title="Scheduled maintenance"
      message="Fuel card authorisation will be unavailable on 18 Jan, 01:00–03:00 MYT."
    />
    <AlertBanner
      variant="success"
      title="Subsidy claim submitted"
      message="RM 7,915 for December 2025 was submitted to the portal."
    />
    <AlertBanner
      variant="warning"
      title="3 vehicles over budget"
      message="WXY 4821, JHT 7742 and BKV 3055 exceeded their monthly fuel limit."
    />
    <AlertBanner
      variant="error"
      title="Transaction declined"
      message="Card •••• 4821 was declined at Petronas Jalan Ampang — daily limit reached."
    />
  </div>
);

export const MessageOnly = () => (
  <div className="max-w-2xl">
    <AlertBanner message="No fuel transactions have been recorded in the last 24 hours." />
  </div>
);

export const Dismissible = () => (
  <div className="max-w-2xl">
    <AlertBanner
      variant="warning"
      title="Odometer readings missing"
      message="7 transactions this week have no odometer reading attached."
      dismissible
    />
  </div>
);
