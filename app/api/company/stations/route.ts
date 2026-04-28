import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.role !== "COMPANY_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const cid = session.user.companyId;
  if (!cid) return NextResponse.json({ error: "No company" }, { status: 400 });

  const rows = await query<{
    id: string;
    name: string;
    address: string | null;
    lat: string | null;
    lng: string | null;
    is_active: boolean;
  }>(
    `SELECT id, name, address, lat, lng, is_active
     FROM stations
     WHERE company_id = $1
     ORDER BY name`,
    [cid]
  );

  return NextResponse.json({ stations: rows });
}
