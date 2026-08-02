import { TopBar } from "fleet-dashboard";

export const Default = () => (
  <div className="bg-background">
    <TopBar userName="Siew Loong Chan" userRole="FLEET_ADMIN" />
  </div>
);

export const WithLogoUpload = () => (
  <div className="bg-background">
    <TopBar
      userName="Siew Loong Chan"
      userRole="FLEET_ADMIN"
      onLogoUpload={() => {}}
    />
  </div>
);

export const Anonymous = () => (
  <div className="bg-background">
    <TopBar />
  </div>
);
