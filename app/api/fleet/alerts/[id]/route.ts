import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { queryOne } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN", "FLEET_MANAGER"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const { id } = await params;

  // Fetch alert + entity context in one query using LEFT JOINs
  const row = await queryOne<{
    id: string;
    severity: string;
    category: string;
    title: string;
    message: string;
    entity_type: string | null;
    entity_id: string | null;
    is_acknowledged: boolean;
    acknowledged_by_name: string | null;
    acknowledged_at: string | null;
    ai_reason: string | null;
    created_at: string;
    // Transaction context
    txn_id: string | null;
    txn_ref: string | null;
    txn_fueled_at: string | null;
    txn_fuel_type: string | null;
    txn_liters: string | null;
    txn_amount_myr: string | null;
    txn_gps_lat: string | null;
    txn_gps_lng: string | null;
    txn_is_anomaly: boolean | null;
    txn_anomaly_reason: string | null;
    txn_payment_method: string | null;
    txn_subsidy_eligible: boolean | null;
    // Vehicle context (from transaction OR direct vehicle alert)
    vehicle_id: string | null;
    vehicle_plate: string | null;
    vehicle_type: string | null;
    vehicle_make: string | null;
    vehicle_model: string | null;
    vehicle_status: string | null;
    vehicle_fuel_capacity_l: string | null;
    // Driver context
    driver_id: string | null;
    driver_name: string | null;
    driver_ic: string | null;
    driver_phone: string | null;
    // Station context
    station_id: string | null;
    station_name: string | null;
    station_address: string | null;
    station_brand: string | null;
  }>(
    `SELECT
        a.id, a.severity, a.category, a.title, a.message,
        a.entity_type, a.entity_id::text, a.is_acknowledged,
        u.full_name AS acknowledged_by_name, a.acknowledged_at,
        a.ai_reason, a.created_at,
        -- Transaction (when entity_type = 'transaction')
        t.id::text             AS txn_id,
        t.receipt_no           AS txn_ref,
        t.fueled_at            AS txn_fueled_at,
        t.fuel_type            AS txn_fuel_type,
        t.liters               AS txn_liters,
        t.total_myr            AS txn_amount_myr,
        tv.last_lat::text      AS txn_gps_lat,
        tv.last_lng::text      AS txn_gps_lng,
        t.is_anomaly           AS txn_is_anomaly,
        t.anomaly_reason       AS txn_anomaly_reason,
        t.payment_method       AS txn_payment_method,
        t.subsidy_eligible     AS txn_subsidy_eligible,
        -- Vehicle (via transaction, or direct when entity_type = 'vehicle')
        COALESCE(tv.id, vv.id)::text                       AS vehicle_id,
        COALESCE(tv.plate, vv.plate)                       AS vehicle_plate,
        COALESCE(tv.make, vv.make)                         AS vehicle_type,
        COALESCE(tv.make, vv.make)                         AS vehicle_make,
        COALESCE(tv.model, vv.model)                       AS vehicle_model,
        COALESCE(tv.status, vv.status)                     AS vehicle_status,
        COALESCE(tv.tank_capacity_l, vv.tank_capacity_l)::text AS vehicle_fuel_capacity_l,
        -- Driver (via transaction)
        d.id::text             AS driver_id,
        d.full_name            AS driver_name,
        d.ic_number            AS driver_ic,
        d.phone                AS driver_phone,
        -- Station
        s.id::text             AS station_id,
        s.name                 AS station_name,
        s.address              AS station_address,
        NULL::text             AS station_brand
     FROM alerts a
     LEFT JOIN users u
        ON u.id = a.acknowledged_by
     -- Transaction join (entity_type = 'transaction')
     LEFT JOIN transactions t
        ON a.entity_type = 'transaction' AND t.id = a.entity_id::uuid
     LEFT JOIN vehicles tv ON t.vehicle_id = tv.id
     LEFT JOIN drivers d   ON t.driver_id  = d.id
     LEFT JOIN stations s  ON t.station_id = s.id
     -- Direct vehicle join (entity_type = 'vehicle')
     LEFT JOIN vehicles vv
        ON a.entity_type = 'vehicle' AND vv.id = a.entity_id::uuid
     WHERE a.id = $1::uuid AND a.fleet_company_id = $2`,
    [id, fid]
  );

  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json(row);
}
