import { NextRequest, NextResponse } from "next/server";
import { queryOne } from "@/lib/db";

// Internal endpoint — called by NFC tap / Sunmi EDC auth flow.
// No session required; caller must be internal service or trusted backend.
export async function POST(req: NextRequest) {
  const body = await req.json() as { driverId: string; vehicleId: string };

  if (!body.driverId || !body.vehicleId) {
    return NextResponse.json({ error: "driverId and vehicleId are required" }, { status: 400 });
  }

  const row = await queryOne<{ id: string; is_primary: boolean }>(
    `SELECT id, is_primary
     FROM driver_vehicle_assignments
     WHERE driver_id  = $1
       AND vehicle_id = $2
       AND valid_from <= now()
       AND (valid_until IS NULL OR valid_until > now())
     LIMIT 1`,
    [body.driverId, body.vehicleId]
  );

  if (!row) {
    return NextResponse.json({ assigned: false, isPrimary: false });
  }

  return NextResponse.json({ assigned: true, isPrimary: row.is_primary });
}
