import type { Role } from "./index";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  companyId: string | null;
  fleetCompanyId: string | null;
  branding: CompanyBranding | null;
}

export interface CompanyBranding {
  primaryColor: string;
  accentColor: string;
  bgColor: string;
  logoUrl: string | null;
  fontFamily: string;
  companyName: string;
}

declare module "next-auth" {
  interface Session {
    user: SessionUser;
  }
  interface User extends SessionUser {}
}

declare module "@auth/core/jwt" {
  interface JWT extends SessionUser {}
}
