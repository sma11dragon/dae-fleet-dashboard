import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { queryOne } from "./db";
import type { Role } from "@/types/index";
import type { CompanyBranding, SessionUser } from "@/types/auth";

async function fetchBranding(
  role: Role,
  companyId: string | null
): Promise<CompanyBranding | null> {
  if (!companyId) return null;

  // COMPANY_ADMIN → branding lives on companies
  // FLEET_ADMIN / FLEET_MANAGER → resolve via fleet_companies → companies
  let row: { branding: Record<string, unknown> } | null = null;

  if (role === "COMPANY_ADMIN" || role === "SUPER_ADMIN") {
    row = await queryOne<{ branding: Record<string, unknown> }>(
      "SELECT branding FROM companies WHERE id = $1",
      [companyId]
    );
  } else if (role === "FLEET_ADMIN" || role === "FLEET_MANAGER" || role === "DRIVER") {
    row = await queryOne<{ branding: Record<string, unknown> }>(
      `SELECT c.branding
       FROM fleet_companies fc
       JOIN companies c ON c.id = fc.fuel_company_id
       WHERE fc.id = $1`,
      [companyId]
    );
  }

  if (!row || !row.branding || Object.keys(row.branding).length === 0) return null;

  const b = row.branding;
  return {
    primaryColor: (b.primaryColor as string) ?? "#3B82F6",
    accentColor: (b.accentColor as string) ?? "#60A5FA",
    bgColor: (b.bgColor as string) ?? "#0A0F1E",
    logoUrl: (b.logoUrl as string) ?? null,
    fontFamily: (b.fontFamily as string) ?? "Inter",
    companyName: (b.companyName as string) ?? "",
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const user = await queryOne<{
          id: string;
          email: string;
          password_hash: string;
          full_name: string;
          role: string;
          company_id: string | null;
          fleet_company_id: string | null;
          is_active: boolean;
        }>(
          `SELECT id, email, password_hash, full_name, role,
                  company_id, fleet_company_id, is_active
           FROM users
           WHERE email = $1`,
          [credentials.email as string]
        );

        if (!user || !user.is_active) return null;

        const valid = await bcrypt.compare(
          credentials.password as string,
          user.password_hash
        );
        if (!valid) return null;

        await queryOne(
          "UPDATE users SET last_login_at = now() WHERE id = $1",
          [user.id]
        );

        const role = user.role as Role;
        const contextId = user.company_id ?? user.fleet_company_id;
        const branding = await fetchBranding(role, contextId);

        const sessionUser: SessionUser = {
          id: user.id,
          email: user.email,
          name: user.full_name,
          role,
          companyId: user.company_id,
          fleetCompanyId: user.fleet_company_id,
          branding,
        };

        return sessionUser;
      },
    }),
  ],

  callbacks: {
    jwt({ token, user }) {
      if (user) {
        const u = user as SessionUser;
        token.id = u.id;
        token.role = u.role;
        token.companyId = u.companyId;
        token.fleetCompanyId = u.fleetCompanyId;
        token.branding = u.branding;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id as string;
      session.user.role = token.role as Role;
      session.user.companyId = token.companyId as string | null;
      session.user.fleetCompanyId = token.fleetCompanyId as string | null;
      session.user.branding = token.branding as CompanyBranding | null;
      return session;
    },
  },

  pages: {
    signIn: "/login",
    error: "/login",
  },

  session: { strategy: "jwt" },
});
