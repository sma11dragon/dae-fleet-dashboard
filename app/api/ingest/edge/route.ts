import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

// IoT edge devices (fuel dispensers, ATG sensors, GPS/OBD) → MQTT → this endpoint
export async function POST(req: NextRequest) {
  const payload = await req.json();

  await pool.query(
    `INSERT INTO iot_events (station_id, vehicle_id, event_type, payload, source)
     VALUES ($1, $2, $3, $4, 'edge')`,
    [payload.stationId ?? null, payload.vehicleId ?? null, payload.eventType ?? "unknown", payload]
  );

  return NextResponse.json({ received: true }, { status: 202 });
}
