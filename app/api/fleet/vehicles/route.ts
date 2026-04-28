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
    plate: string;
    make: string | null;
    model: string | null;
    year: number | null;
    fuel_type: string;
    status: string;
    odometer_km: string | null;
    fuel_level_pct: number | null;
    tank_capacity_l: number | null;
    has_fuel_sensor: boolean;
    last_lat: string | null;
    last_lng: string | null;
    driver_id: string | null;
    driver_name: string | null;
    driver_status: string | null;
    last_fueled_at: string | null;
    last_spend_myr: string | null;
    last_fuel_type: string | null;
    last_liters: string | null;
    last_station_name: string | null;
    has_anomaly: boolean;
    last_anomaly_reason: string | null;
    policy_name: string | null;
    violation_count: number;
  }>(
    `SELECT
       v.id,
       v.plate,
       v.make,
       v.model,
       v.year,
       v.fuel_type,
       v.status,
       v.odometer_km,
       v.fuel_level_pct,
       v.tank_capacity_l,
       v.has_fuel_sensor,
       v.last_lat,
       v.last_lng,
       d.id        AS driver_id,
       d.full_name AS driver_name,
       d.status    AS driver_status,
       t.fueled_at AS last_fueled_at,
       t.total_myr AS last_spend_myr,
       t.fuel_type AS last_fuel_type,
       t.liters    AS last_liters,
       t.station_name AS last_station_name,
       COALESCE(t.is_anomaly, false) AS has_anomaly,
       t.anomaly_reason AS last_anomaly_reason,
       p.name      AS policy_name,
       COALESCE((
         SELECT COUNT(*)::int FROM alerts al
         WHERE al.is_acknowledged = false
           AND (
             (al.entity_type = 'vehicle' AND al.entity_id = v.id)
             OR (al.entity_type = 'transaction' AND EXISTS (
               SELECT 1 FROM transactions tx WHERE tx.id = al.entity_id AND tx.vehicle_id = v.id
             ))
           )
       ), 0) AS violation_count
     FROM vehicles v
     LEFT JOIN drivers d ON d.id = v.driver_id
     LEFT JOIN LATERAL (
       SELECT tx.fueled_at, tx.total_myr, tx.fuel_type, tx.liters, tx.is_anomaly, tx.anomaly_reason,
              s.name AS station_name
       FROM transactions tx
       LEFT JOIN stations s ON s.id = tx.station_id
       WHERE tx.vehicle_id = v.id
       ORDER BY tx.fueled_at DESC
       LIMIT 1
     ) t ON true
     LEFT JOIN LATERAL (
       SELECT name FROM policies
       WHERE fleet_company_id = v.fleet_company_id AND is_active = true
       LIMIT 1
     ) p ON true
     WHERE v.fleet_company_id = $1
     ORDER BY v.plate`,
    [fid]
  );

  return NextResponse.json({ vehicles: rows });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN", "FLEET_MANAGER"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const body = await req.json() as {
    plate: string; make: string; model: string;
    year: number; fuel_type: string; odometer_km?: number;
  };

  if (!body.plate?.trim() || !body.make?.trim() || !body.model?.trim() || !body.year || !body.fuel_type) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  try {
    const row = await queryOne<{ id: string }>(
      `INSERT INTO vehicles (fleet_company_id, plate, make, model, year, fuel_type, odometer_km)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [
        fid,
        body.plate.toUpperCase().trim(),
        body.make.trim(),
        body.model.trim(),
        body.year,
        body.fuel_type,
        body.odometer_km ?? 0,
      ]
    );
    return NextResponse.json({ id: row?.id }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("unique") || msg.includes("duplicate")) {
      return NextResponse.json({ error: "Plate already registered" }, { status: 409 });
    }
    throw err;
  }
}
