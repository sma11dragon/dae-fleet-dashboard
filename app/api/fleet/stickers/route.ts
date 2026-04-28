import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query } from "@/lib/db";

const VALID_STATUSES = ["registered", "active", "destroyed"];

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== "FLEET_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const { searchParams } = new URL(req.url);
  const statusFilter = searchParams.get("status");

  let sql = `
    SELECT s.*, v.plate, u.full_name AS registered_by_name
    FROM nfc_stickers s
    LEFT JOIN vehicles v ON v.id = s.vehicle_id
    LEFT JOIN users u ON u.id = s.registered_by
    WHERE s.fleet_company_id = $1
  `;
  const args: unknown[] = [fid];

  if (statusFilter && VALID_STATUSES.includes(statusFilter)) {
    sql += ` AND s.status = $2`;
    args.push(statusFilter);
  }

  sql += ` ORDER BY s.registered_at DESC`;

  const stickers = await query(sql, args);
  return NextResponse.json({ stickers });
}
