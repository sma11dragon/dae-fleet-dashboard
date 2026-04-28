import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { queryOne } from "@/lib/db";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { token, fullName, password } = body as {
    token: string;
    fullName: string;
    password: string;
  };

  if (!token || !fullName || !password) {
    return NextResponse.json(
      { error: "token, fullName, and password are required" },
      { status: 400 }
    );
  }

  if (password.length < 8) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters" },
      { status: 400 }
    );
  }

  const row = await queryOne<{ id: string; invite_expires_at: string }>(
    `SELECT id, invite_expires_at
     FROM users
     WHERE invite_token = $1 AND is_active = false`,
    [token]
  );

  if (!row) {
    return NextResponse.json({ error: "Invalid or expired invite token" }, { status: 404 });
  }

  if (new Date(row.invite_expires_at) < new Date()) {
    return NextResponse.json({ error: "Invite token has expired" }, { status: 410 });
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await queryOne(
    `UPDATE users
     SET full_name = $1,
         password_hash = $2,
         is_active = true,
         invite_token = NULL,
         invite_expires_at = NULL,
         updated_at = now()
     WHERE id = $3`,
    [fullName, passwordHash, row.id]
  );

  return NextResponse.json({ success: true });
}
