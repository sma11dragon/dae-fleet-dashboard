import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

type Context = { params: Promise<{ id: string }> };

type Sticker = {
  id: string;
  nfc_number: string;
  vehicle_id: string;
  fleet_company_id: string;
  status: string;
  registered_by: string | null;
  registered_by_name: string | null;
  registered_at: string;
  activated_at: string | null;
  destroyed_at: string | null;
  destroy_reason: string | null;
  notes: string | null;
};

export async function GET(_req: NextRequest, { params }: Context) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN", "FLEET_MANAGER"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  // Verify vehicle belongs to this fleet company
  const vehicle = await queryOne<{ id: string; active_sticker_id: string | null }>(
    `SELECT id, active_sticker_id FROM vehicles WHERE id = $1 AND fleet_company_id = $2`,
    [id, fid]
  );
  if (!vehicle) return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });

  // Current active/registered sticker
  const current = vehicle.active_sticker_id
    ? await queryOne<Sticker>(
        `SELECT s.*, u.full_name AS registered_by_name
         FROM nfc_stickers s
         LEFT JOIN users u ON u.id = s.registered_by
         WHERE s.id = $1`,
        [vehicle.active_sticker_id]
      )
    : await queryOne<Sticker>(
        `SELECT s.*, u.full_name AS registered_by_name
         FROM nfc_stickers s
         LEFT JOIN users u ON u.id = s.registered_by
         WHERE s.vehicle_id = $1 AND s.status = 'registered'
         ORDER BY s.registered_at DESC
         LIMIT 1`,
        [id]
      );

  // Full history (all stickers ever linked to this vehicle)
  const history = await query<Sticker>(
    `SELECT s.*, u.full_name AS registered_by_name
     FROM nfc_stickers s
     LEFT JOIN users u ON u.id = s.registered_by
     WHERE s.vehicle_id = $1
     ORDER BY s.registered_at DESC`,
    [id]
  );

  return NextResponse.json({ sticker: current ?? null, history });
}

export async function POST(req: NextRequest, { params }: Context) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user || session.user.role !== "FLEET_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const body = await req.json() as { nfcNumber?: string; notes?: string };
  const nfcNumber = body.nfcNumber?.trim();
  if (!nfcNumber || nfcNumber.length < 8 || nfcNumber.length > 32) {
    return NextResponse.json({ error: "nfcNumber must be 8–32 characters" }, { status: 400 });
  }
  if (!/^[a-zA-Z0-9]+$/.test(nfcNumber)) {
    return NextResponse.json({ error: "nfcNumber must be alphanumeric" }, { status: 400 });
  }

  // Verify vehicle belongs to this fleet company
  const vehicle = await queryOne<{ id: string; plate: string; active_sticker_id: string | null }>(
    `SELECT id, plate, active_sticker_id FROM vehicles WHERE id = $1 AND fleet_company_id = $2`,
    [id, fid]
  );
  if (!vehicle) return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });

  // Block if vehicle already has an active sticker
  if (vehicle.active_sticker_id) {
    return NextResponse.json(
      { error: "This vehicle already has an active NFC sticker. Destroy it before registering a new one." },
      { status: 409 }
    );
  }

  // Block if a registered (pending) sticker already exists
  const pending = await queryOne<{ id: string }>(
    `SELECT id FROM nfc_stickers WHERE vehicle_id = $1 AND status = 'registered'`,
    [id]
  );
  if (pending) {
    return NextResponse.json(
      { error: "This vehicle already has a sticker pending activation. Activate or cancel it first." },
      { status: 409 }
    );
  }

  // Check global uniqueness of nfcNumber
  const conflict = await queryOne<{ vehicle_id: string | null; plate: string | null }>(
    `SELECT s.vehicle_id, v.plate
     FROM nfc_stickers s
     LEFT JOIN vehicles v ON v.id = s.vehicle_id
     WHERE s.nfc_number = $1`,
    [nfcNumber]
  );
  if (conflict) {
    const plateInfo = conflict.plate ? ` to vehicle ${conflict.plate}` : "";
    return NextResponse.json(
      { error: `This NFC tag is already registered${plateInfo}. Each tag can only be used once.` },
      { status: 409 }
    );
  }

  const sticker = await queryOne<Sticker>(
    `INSERT INTO nfc_stickers
       (nfc_number, vehicle_id, fleet_company_id, status, registered_by, notes)
     VALUES ($1, $2, $3, 'registered', $4, $5)
     RETURNING *`,
    [nfcNumber, id, fid, session.user.id, body.notes ?? null]
  );

  return NextResponse.json({ sticker }, { status: 201 });
}
