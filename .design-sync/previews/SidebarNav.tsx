import { SidebarNav, PreviewRouteProvider } from "fleet-dashboard";

// The rail mounts collapsed (56px); the chevron at the bottom expands it to
// 224px. Which items appear is driven entirely by `role`.
const Rail = ({ children }: { children: React.ReactNode }) => (
  <div className="w-[260px] h-[440px] p-3 bg-background">{children}</div>
);

export const FleetAdmin = () => (
  <PreviewRouteProvider pathname="/fleet">
    <Rail>
      <SidebarNav role="FLEET_ADMIN" companyName="DAE Energy" />
    </Rail>
  </PreviewRouteProvider>
);

export const FleetManager = () => (
  <PreviewRouteProvider pathname="/fleet/vehicles">
    <Rail>
      <SidebarNav role="FLEET_MANAGER" companyName="Flash Express" />
    </Rail>
  </PreviewRouteProvider>
);

export const SuperAdmin = () => (
  <PreviewRouteProvider pathname="/super/dashboard">
    <Rail>
      <SidebarNav role="SUPER_ADMIN" companyName="DAE" />
    </Rail>
  </PreviewRouteProvider>
);
