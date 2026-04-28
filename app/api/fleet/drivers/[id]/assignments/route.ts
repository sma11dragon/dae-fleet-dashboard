import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

type Context = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Context) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN", "FLEET_MANAGER"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const assignments = await query<{
    id: string;
    vehicle_id: string;
    plate: string;
    make: string;
    model: string;
    vehicle_status: string;
    fuel_type: string;
    is_primary: boolean;
    valid_from: string;
    valid_until: string | null;
    assigned_by_name: string | null;
    notes: string | null;
    created_at: string;
    is_active: boolean;
  }>(
    `SELECT dva.id,
            v.id            AS vehicle_id,
            v.plate,
            v.make,
            v.model,
            v.status        AS vehicle_status,
            v.fuel_type,
            dva.is_primary,
            dva.valid_from,
            dva.valid_until,
            u.full_name     AS assigned_by_name,
            dva.notes,
            dva.created_at,
            (dva.valid_from <= now()
             AND (dva.valid_until IS NULL OR dva.valid_until > now())
            )               AS is_active
     FROM driver_vehicle_assignments dva
     JOIN vehicles v ON v.id = dva.vehicle_id
     LEFT JOIN users u ON u.id = dva.assigned_by
     WHERE dva.driver_id = $1
       AND dva.fleet_company_id = $2
     ORDER BY dva.is_primary DESC, dva.valid_from DESC`,
    [id, fid]
  );

  return NextResponse.json({ assignments });
}

export async function POST(req: NextRequest, { params }: Context) {
  const { id: driverId } = await params;
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const body = await req.json() as {
    vehicleId: string;
    isPrimary?: boolean;
    validFrom?: string;
    validUntil?: string;
    notes?: string;
  };

  if (!body.vehicleId) {
    return NextResponse.json({ error: "vehicleId is required" }, { status: 400 });
  }

  // Verify vehicle belongs to same fleet company
  const vehicle = await queryOne<{ id: string }>(
    `SELECT id FROM vehicles WHERE id = $1 AND fleet_company_id = $2`,
    [body.vehicleId, fid]
  );
  if (!vehicle) {
    return NextResponse.json({ error: "Vehicle not found in this fleet" }, { status: 404 });
  }

  // Verify driver belongs to same fleet company
  const driver = await queryOne<{ id: string }>(
    `SELECT id FROM drivers WHERE id = $1 AND fleet_company_id = $2`,
    [driverId, fid]
  );
  if (!driver) {
    return NextResponse.json({ error: "Driver not found in this fleet" }, { status: 404 });
  }

  const assignment = await queryOne<{ id: string }>(
    `INSERT INTO driver_vehicle_assignments
       (driver_id, vehicle_id, fleet_company_id, is_primary, valid_from, valid_until, assigned_by, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (driver_id, vehicle_id) DO UPDATE
       SET is_primary  = EXCLUDED.is_primary,
           valid_from  = EXCLUDED.valid_from,
           valid_until = EXCLUDED.valid_until,
           assigned_by = EXCLUDED.assigned_by,
           notes       = EXCLUDED.notes,
           updated_at  = now()
     RETURNING id`,
    [
      driverId,
      body.vehicleId,
      fid,
      body.isPrimary ?? false,
      body.validFrom ?? new Date().toISOString(),
      body.validUntil ?? null,
      session.user.id ?? null,
      body.notes ?? null,
    ]
  );

  return NextResponse.json({ id: assignment?.id }, { status: 201 });
}
