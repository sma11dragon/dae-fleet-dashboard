import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query } from "@/lib/db";

export async function PATCH(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN", "FLEET_MANAGER"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const body = await req.json() as { logId?: string; thumbsUp?: boolean };
  const { logId, thumbsUp } = body;
  if (!logId || thumbsUp === undefined) {
    return NextResponse.json({ error: "logId and thumbsUp required" }, { status: 400 });
  }

  await query(
    `UPDATE ai_query_log SET thumbs_up = $1 WHERE id = $2::uuid AND fleet_company_id = $3`,
    [thumbsUp, logId, fid]
  );

  return NextResponse.json({ ok: true });
}
