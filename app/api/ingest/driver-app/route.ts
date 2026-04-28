import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

// DAE Driver App → GPS pings, check-in/check-out events
export async function POST(req: NextRequest) {
  const payload = await req.json();
  const { vehicleId, lat, lng, speedKmh, headingDeg, eventType } = payload;

  if (!vehicleId) return NextResponse.json({ error: "vehicleId required" }, { status: 400 });

  if (lat && lng) {
    await pool.query(
      `INSERT INTO gps_pings (vehicle_id, lat, lng, speed_kmh, heading_deg)
       VALUES ($1, $2, $3, $4, $5)`,
      [vehicleId, lat, lng, speedKmh ?? null, headingDeg ?? null]
    );

    await pool.query(
      `UPDATE vehicles SET last_lat=$1, last_lng=$2, last_gps_at=now() WHERE id=$3`,
      [lat, lng, vehicleId]
    );
  }

  if (eventType) {
    await pool.query(
      `INSERT INTO iot_events (vehicle_id, event_type, payload, source)
       VALUES ($1, $2, $3, 'driver_app')`,
      [vehicleId, eventType, payload]
    );
  }

  return NextResponse.json({ received: true }, { status: 202 });
}
