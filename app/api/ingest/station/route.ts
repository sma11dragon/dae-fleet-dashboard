import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

// DAE Station Manager App → dispenser readings, transaction events
export async function POST(req: NextRequest) {
  const payload = await req.json();
  const { stationId, dispenserId, nozzleId, fuelType, cumulativeLiters } = payload;

  if (!stationId) return NextResponse.json({ error: "stationId required" }, { status: 400 });

  if (dispenserId && nozzleId && cumulativeLiters != null) {
    await pool.query(
      `INSERT INTO fuel_dispenser_readings (station_id, dispenser_id, nozzle_id, fuel_type, cumulative_l)
       VALUES ($1, $2, $3, $4, $5)`,
      [stationId, dispenserId, nozzleId, fuelType ?? "RON95", cumulativeLiters]
    );
  }

  await pool.query(
    `INSERT INTO iot_events (station_id, event_type, payload, source)
     VALUES ($1, $2, $3, 'station')`,
    [stationId, payload.eventType ?? "dispenser_reading", payload]
  );

  return NextResponse.json({ received: true }, { status: 202 });
}
