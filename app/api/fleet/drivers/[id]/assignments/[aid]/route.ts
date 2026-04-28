import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { queryOne } from "@/lib/db";

type Context = { params: Promise<{ id: string; aid: string }> };

export async function PATCH(req: NextRequest, { params }: Context) {
  const { id: driverId, aid } = await params;
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const body = await req.json() as Partial<{
    validUntil: string | null;
    isPrimary: boolean;
    notes: string;
  }>;

  const sets: string[] = [];
  const vals: unknown[] = [];

  if (body.validUntil !== undefined) {
    sets.push(`valid_until = $${vals.length + 1}`);
    vals.push(body.validUntil ?? null);
  }
  if (body.isPrimary !== undefined) {
    sets.push(`is_primary = $${vals.length + 1}`);
    vals.push(body.isPrimary);
  }
  if (body.notes !== undefined) {
    sets.push(`notes = $${vals.length + 1}`);
    vals.push(body.notes);
  }

  if (sets.length === 0) return NextResponse.json({ error: "Nothing to update" }, { status: 400 });

  sets.push(`updated_at = now()`);
  vals.push(aid, driverId, fid);
  const aidIdx = vals.length - 2;
  const didIdx = vals.length - 1;
  const fidIdx = vals.length;

  const row = await queryOne<{ id: string }>(
    `UPDATE driver_vehicle_assignments
     SET ${sets.join(", ")}
     WHERE id = $${aidIdx} AND driver_id = $${didIdx} AND fleet_company_id = $${fidIdx}
     RETURNING id`,
    vals
  );
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: Context) {
  const { id: driverId, aid } = await params;
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  // Revoke = set valid_until = now() (preserves history)
  const row = await queryOne<{ id: string }>(
    `UPDATE driver_vehicle_assignments
     SET valid_until = now(), updated_at = now()
     WHERE id = $1 AND driver_id = $2 AND fleet_company_id = $3
       AND (valid_until IS NULL OR valid_until > now())
     RETURNING id`,
    [aid, driverId, fid]
  );
  if (!row) return NextResponse.json({ error: "Not found or already revoked" }, { status: 404 });

  return NextResponse.json({ ok: true });
}
