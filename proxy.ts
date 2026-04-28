import { getToken } from "next-auth/jwt";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Role → home page
const ROLE_HOME: Record<string, string> = {
  SUPER_ADMIN:   "/super/dashboard",
  COMPANY_ADMIN: "/company/dashboard",
  FLEET_ADMIN:   "/fleet/dashboard",
  FLEET_MANAGER: "/fleet/dashboard",
  DRIVER:        "/driver/dashboard",
};

// Role → exclusively allowed top-level prefixes (strict: no cross-role access)
const ROLE_ROUTES: Record<string, string[]> = {
  SUPER_ADMIN:   ["/super"],
  COMPANY_ADMIN: ["/company"],
  FLEET_ADMIN:   ["/fleet"],
  FLEET_MANAGER: ["/fleet"],
  DRIVER:        ["/driver"],
};

// FLEET_MANAGER is blocked from these sub-paths even within /fleet
const FLEET_MANAGER_BLOCKED = [
  "/fleet/wallet",
  "/fleet/subsidies",
  "/fleet/benchmarks",
  "/fleet/integrations",
];

async function getSessionToken(req: NextRequest) {
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  const secureCookie = req.url.startsWith("https");
  const cookieName = secureCookie
    ? "__Secure-authjs.session-token"
    : "authjs.session-token";
  return getToken({ req, secret, cookieName });
}

export default async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Authenticated users on login/register → redirect to their home
  if (pathname === "/login" || pathname === "/register") {
    const token = await getSessionToken(req);
    if (token?.role) {
      const home = ROLE_HOME[token.role as string] ?? "/login";
      return NextResponse.redirect(new URL(home, req.url));
    }
    return NextResponse.next();
  }

  // All dashboard routes require authentication
  const token = await getSessionToken(req);

  if (!token) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const role = token.role as string | undefined;
  if (!role) return NextResponse.redirect(new URL("/login", req.url));

  // FLEET_MANAGER: block admin-only sub-pages even on direct URL entry
  if (role === "FLEET_MANAGER") {
    const blocked = FLEET_MANAGER_BLOCKED.some(p => pathname.startsWith(p));
    if (blocked) {
      return NextResponse.redirect(new URL("/fleet/dashboard", req.url));
    }
  }

  // Strict role → prefix guard (no cross-role access)
  const allowed = ROLE_ROUTES[role] ?? [];
  const onAllowedRoute = allowed.some(prefix => pathname.startsWith(prefix));

  if (!onAllowedRoute) {
    const home = ROLE_HOME[role] ?? "/login";
    return NextResponse.redirect(new URL(home, req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/login",
    "/register",
    "/super/:path*",
    "/company/:path*",
    "/fleet/:path*",
    "/driver/:path*",
  ],
};
