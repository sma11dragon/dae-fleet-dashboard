import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { queryOne } from "@/lib/db";

type Context = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, { params }: Context) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user || session.user.role !== "FLEET_ADMIN") {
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

  // Find the registered (pending) sticker for this vehicle
  const sticker = await queryOne<{ id: string; status: string }>(
    `SELECT id, status FROM nfc_stickers WHERE vehicle_id = $1 AND status = 'registered'`,
    [id]
  );
  if (!sticker) {
    return NextResponse.json(
      { error: "No sticker in 'registered' status found for this vehicle." },
      { status: 409 }
    );
  }

  // Transition: registered → active
  const updated = await queryOne(
    `UPDATE nfc_stickers
     SET status = 'active', activated_at = now(), updated_at = now()
     WHERE id = $1
     RETURNING *`,
    [sticker.id]
  );

  // Set vehicles.active_sticker_id
  await queryOne(
    `UPDATE vehicles SET active_sticker_id = $1 WHERE id = $2`,
    [sticker.id, id]
  );

  return NextResponse.json({ success: true, sticker: updated });
}
