import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rows = await query<{
    id: string;
    name: string;
    type: string;
    status: string;
    registration_no: string | null;
    email: string | null;
    fleet_count: string;
    user_count: string;
    created_at: string;
  }>(
    `SELECT
       c.id, c.name, c.type, c.status, c.registration_no, c.email, c.created_at,
       (SELECT COUNT(*) FROM fleet_companies fc WHERE fc.fuel_company_id = c.id)::text AS fleet_count,
       (SELECT COUNT(*) FROM users u WHERE u.company_id = c.id)::text AS user_count
     FROM companies c
     ORDER BY c.created_at DESC`
  );

  return NextResponse.json({ companies: rows });
}

export async function PATCH(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id, action } = await req.json() as { id: string; action: "activate" | "suspend" };
  if (!id || !["activate", "suspend"].includes(action)) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const newStatus = action === "activate" ? "active" : "suspended";

  const updated = await queryOne<{ id: string; status: string }>(
    `UPDATE companies SET status = $1, updated_at = now()
     WHERE id = $2
     RETURNING id, status`,
    [newStatus, id]
  );

  if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ company: updated });
}
