import { NextResponse } from "next/server";
import { queryOne } from "@/lib/db";

export async function GET() {
  try {
    const row = await queryOne<{ email: string; is_active: boolean }>(
      "SELECT email, is_active FROM users WHERE email = 'admin@klexpress.com' LIMIT 1"
    );
    return NextResponse.json({ db: "ok", user: row });
  } catch (e) {
    return NextResponse.json({ db: "error", message: String(e) }, { status: 500 });
  }
}
