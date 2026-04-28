import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rows = await query<{
    id: string;
    full_name: string;
    email: string;
    role: string;
    is_active: boolean;
    company_name: string | null;
    fleet_name: string | null;
    last_login_at: string | null;
    created_at: string;
  }>(
    `SELECT
       u.id, u.full_name, u.email, u.role, u.is_active, u.last_login_at, u.created_at,
       c.name  AS company_name,
       fc.name AS fleet_name
     FROM users u
     LEFT JOIN companies     c  ON c.id  = u.company_id
     LEFT JOIN fleet_companies fc ON fc.id = u.fleet_company_id
     ORDER BY u.created_at DESC
     LIMIT 200`
  );

  return NextResponse.json({ users: rows });
}
