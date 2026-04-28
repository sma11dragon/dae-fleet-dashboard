import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN", "FLEET_MANAGER"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const rows = await query<{
    id: string;
    full_name: string;
    ic_number: string;
    phone: string;
    email: string | null;
    license_no: string | null;
    license_expiry: string | null;
    status: string;
    daily_limit_myr: string;
    daily_limit_liters: string;
    allowed_fuel_types: string;
    benchmark_score: number | null;
    assigned_plate: string | null;
    assigned_vehicle_id: string | null;
    tx_count: string;
    total_spend_myr: string;
  }>(
    `SELECT d.id, d.full_name, d.ic_number, d.phone, d.email,
            d.license_no, d.license_expiry, d.status,
            d.daily_limit_myr, d.daily_limit_liters,
            d.allowed_fuel_types, d.benchmark_score,
            v.plate                           AS assigned_plate,
            v.id                              AS assigned_vehicle_id,
            COUNT(t.id)::text                 AS tx_count,
            COALESCE(SUM(t.total_myr), 0)::text AS total_spend_myr
     FROM drivers d
     LEFT JOIN vehicles v   ON v.driver_id = d.id AND v.status != 'offline'
     LEFT JOIN transactions t ON t.driver_id = d.id
     WHERE d.fleet_company_id = $1
     GROUP BY d.id, v.plate, v.id
     ORDER BY d.full_name`,
    [fid]
  );

  return NextResponse.json({ drivers: rows });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const body = await req.json() as {
    full_name: string;
    ic_number: string;
    phone: string;
    email?: string;
    license_no?: string;
    license_expiry?: string;
    daily_limit_myr?: number;
    daily_limit_liters?: number;
    allowed_fuel_types?: string[];
  };

  if (!body.full_name?.trim() || !body.ic_number?.trim() || !body.phone?.trim()) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const fuelTypes = body.allowed_fuel_types?.length ? body.allowed_fuel_types : ["RON95"];

  const row = await queryOne<{ id: string }>(
    `INSERT INTO drivers
       (fleet_company_id, full_name, ic_number, phone, email,
        license_no, license_expiry, daily_limit_myr, daily_limit_liters, allowed_fuel_types)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::fuel_type[])
     RETURNING id`,
    [
      fid,
      body.full_name.trim(),
      body.ic_number.trim(),
      body.phone.trim(),
      body.email?.trim() || null,
      body.license_no?.trim() || null,
      body.license_expiry || null,
      body.daily_limit_myr ?? 200,
      body.daily_limit_liters ?? 60,
      `{${fuelTypes.join(",")}}`,
    ]
  );

  return NextResponse.json({ id: row?.id }, { status: 201 });
}
