import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { queryOne } from "@/lib/db";

type Context = { params: Promise<{ id: string }> };

const VALID_REASONS = ["damaged", "removed / tampered", "vehicle sold", "lost", "other"];

export async function POST(req: NextRequest, { params }: Context) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user || session.user.role !== "FLEET_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const body = await req.json() as { reason?: string; notes?: string };
  const reason = body.reason?.trim();
  if (!reason || !VALID_REASONS.includes(reason)) {
    return NextResponse.json(
      { error: `reason is required. Must be one of: ${VALID_REASONS.join(", ")}` },
      { status: 400 }
    );
  }
  if (reason === "other" && !body.notes?.trim()) {
    return NextResponse.json(
      { error: "notes is required when reason is 'other'" },
      { status: 400 }
    );
  }

  // Verify vehicle belongs to this fleet company
  const vehicle = await queryOne<{ id: string; active_sticker_id: string | null }>(
    `SELECT id, active_sticker_id FROM vehicles WHERE id = $1 AND fleet_company_id = $2`,
    [id, fid]
  );
  if (!vehicle) return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });

  // Must have an active sticker
  if (!vehicle.active_sticker_id) {
    return NextResponse.json(
      { error: "No active sticker found for this vehicle." },
      { status: 409 }
    );
  }

  // Verify the sticker is in 'active' status
  const sticker = await queryOne<{ id: string; status: string }>(
    `SELECT id, status FROM nfc_stickers WHERE id = $1 AND status = 'active'`,
    [vehicle.active_sticker_id]
  );
  if (!sticker) {
    return NextResponse.json(
      { error: "Sticker is not in 'active' status. Only active stickers can be destroyed." },
      { status: 409 }
    );
  }

  // Transition: active → destroyed
  const updated = await queryOne(
    `UPDATE nfc_stickers
     SET status = 'destroyed', destroyed_at = now(), destroy_reason = $2,
         notes = COALESCE($3, notes), updated_at = now()
     WHERE id = $1
     RETURNING *`,
    [sticker.id, reason, body.notes ?? null]
  );

  // Clear vehicles.active_sticker_id
  await queryOne(
    `UPDATE vehicles SET active_sticker_id = NULL WHERE id = $1`,
    [id]
  );

  return NextResponse.json({ success: true, sticker: updated });
}
