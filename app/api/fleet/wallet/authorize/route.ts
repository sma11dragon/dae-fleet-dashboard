import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { checkWalletBalance } from "@/lib/wallet";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN", "FLEET_MANAGER"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const { searchParams } = new URL(req.url);
  const amount = parseFloat(searchParams.get("amount") ?? "0");

  if (isNaN(amount) || amount <= 0) {
    return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
  }

  const result = await checkWalletBalance(fid, amount);
  return NextResponse.json(result);
}
