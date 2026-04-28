import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN", "FLEET_MANAGER"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const rows = await query<{
    id: string;
    name: string;
    allowed_fuel_types: string;
    daily_limit_myr: string | null;
    daily_limit_liters: string | null;
    allowed_hours_start: string | null;
    allowed_hours_end: string | null;
    is_active: boolean;
  }>(
    `SELECT id, name, allowed_fuel_types, daily_limit_myr,
            daily_limit_liters, allowed_hours_start, allowed_hours_end, is_active
     FROM policies
     WHERE fleet_company_id = $1
       AND is_active = true
     ORDER BY name`,
    [fid]
  );

  return NextResponse.json({ policies: rows });
}
