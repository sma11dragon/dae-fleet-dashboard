export const runtime = "nodejs";

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { randomBytes } from "crypto";
import type { Role } from "@/types/index";

const INVITE_TTL_HOURS = 72;

const ALLOWED_ROLES_TO_INVITE: Record<Role, Role[]> = {
  SUPER_ADMIN: ["SUPER_ADMIN", "COMPANY_ADMIN", "FLEET_ADMIN", "FLEET_MANAGER", "DRIVER"],
  COMPANY_ADMIN: ["FLEET_ADMIN", "FLEET_MANAGER", "DRIVER"],
  FLEET_ADMIN: ["FLEET_MANAGER", "DRIVER"],
  FLEET_MANAGER: ["DRIVER"],
  DRIVER: [],
};

// POST /api/auth/invite — generate an invite token
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { email, role, companyId, fleetCompanyId } = body as {
    email: string;
    role: Role;
    companyId?: string;
    fleetCompanyId?: string;
  };

  if (!email || !role) {
    return NextResponse.json({ error: "email and role are required" }, { status: 400 });
  }

  const issuerRole = session.user.role;
  if (!ALLOWED_ROLES_TO_INVITE[issuerRole]?.includes(role)) {
    return NextResponse.json({ error: "Insufficient permissions to invite this role" }, { status: 403 });
  }

  // Check no existing active user with this email
  const existing = await queryOne(
    "SELECT id FROM users WHERE email = $1",
    [email]
  );
  if (existing) {
    return NextResponse.json({ error: "Email already registered" }, { status: 409 });
  }

  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + INVITE_TTL_HOURS * 60 * 60 * 1000);

  // Upsert a placeholder user row holding the invite
  await query(
    `INSERT INTO users (email, password_hash, full_name, role, company_id, fleet_company_id, invite_token, invite_expires_at, is_active)
     VALUES ($1, '', '', $2, $3, $4, $5, $6, false)
     ON CONFLICT (email) DO UPDATE
       SET invite_token = $5, invite_expires_at = $6`,
    [email, role, companyId ?? null, fleetCompanyId ?? null, token, expiresAt]
  );

  const inviteUrl = `${process.env.NEXTAUTH_URL ?? ""}/register?token=${token}`;

  return NextResponse.json({ token, inviteUrl, expiresAt });
}

// GET /api/auth/invite?token=xxx — validate a token before registration
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  if (!token) {
    return NextResponse.json({ error: "Missing token" }, { status: 400 });
  }

  const row = await queryOne<{
    email: string;
    role: string;
    company_id: string | null;
    fleet_company_id: string | null;
    invite_expires_at: string;
  }>(
    `SELECT email, role, company_id, fleet_company_id, invite_expires_at
     FROM users
     WHERE invite_token = $1 AND is_active = false`,
    [token]
  );

  if (!row) {
    return NextResponse.json({ error: "Invalid or expired token" }, { status: 404 });
  }

  if (new Date(row.invite_expires_at) < new Date()) {
    return NextResponse.json({ error: "Token has expired" }, { status: 410 });
  }

  return NextResponse.json({
    email: row.email,
    role: row.role,
    companyId: row.company_id,
    fleetCompanyId: row.fleet_company_id,
  });
}
