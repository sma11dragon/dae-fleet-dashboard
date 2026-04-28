import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.role ?? "";
  if (!["FLEET_ADMIN", "FLEET_MANAGER", "SUPER_ADMIN", "COMPANY_ADMIN"].includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rows = await query<{
    id: string;
    name: string;
    address: string | null;
    lat: string;
    lng: string;
    company_id: string;
    company_name: string;
  }>(
    `SELECT s.id, s.name, s.address,
            s.lat::text, s.lng::text,
            s.company_id,
            c.name AS company_name
     FROM stations s
     JOIN companies c ON s.company_id = c.id
     WHERE s.is_active = true
       AND s.lat IS NOT NULL
       AND s.lng IS NOT NULL
     ORDER BY s.name`,
    []
  );

  return NextResponse.json({ stations: rows });
}
