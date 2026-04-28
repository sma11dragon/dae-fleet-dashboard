import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { mergeBranding } from "@/lib/branding";
import type { CompanyBranding } from "@/types/auth";

type Params = { params: Promise<{ id: string }> };

// ── GET /api/companies/[id]/branding ────────────────────────────────────────
// Returns the company's branding merged with DAE defaults.
// Accessible by SUPER_ADMIN only.

export async function GET(_req: NextRequest, { params }: Params) {
  const session = await auth();
  if (!session?.user || session.user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  const row = await queryOne<{ name: string; branding: CompanyBranding }>(
    "SELECT name, branding FROM companies WHERE id = $1",
    [id]
  );

  if (!row) {
    return NextResponse.json({ error: "Company not found" }, { status: 404 });
  }

  return NextResponse.json({
    companyId: id,
    companyName: row.name,
    branding: mergeBranding(row.branding),
  });
}

// ── PATCH /api/companies/[id]/branding ───────────────────────────────────────
// Merges provided branding keys into the existing JSONB.
// Accessible by SUPER_ADMIN only.
// Body: Partial<CompanyBranding>

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;
const ALLOWED_FONTS = [
  "Inter", "Arial", "Helvetica", "Segoe UI", "Roboto",
  "Open Sans", "Lato", "Calibri", "Calibri Light", "Georgia",
];

function validateBranding(body: Record<string, unknown>): string | null {
  const colorFields = ["primaryColor", "accentColor", "bgColor"] as const;
  for (const field of colorFields) {
    if (body[field] !== undefined && !HEX_RE.test(String(body[field]))) {
      return `${field} must be a valid 6-digit hex color (e.g. #1F3C88)`;
    }
  }
  if (body.fontFamily !== undefined) {
    const font = String(body.fontFamily).trim();
    if (font.length === 0 || font.length > 64) {
      return "fontFamily must be between 1 and 64 characters";
    }
  }
  if (body.logoUrl !== undefined && body.logoUrl !== null) {
    const url = String(body.logoUrl);
    if (url.length > 512) return "logoUrl must be under 512 characters";
    if (!/^https?:\/\//i.test(url)) return "logoUrl must be a full https URL";
  }
  if (body.companyName !== undefined) {
    const name = String(body.companyName).trim();
    if (name.length === 0 || name.length > 128) {
      return "companyName must be between 1 and 128 characters";
    }
  }
  return null;
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const session = await auth();
  if (!session?.user || session.user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  const existing = await queryOne<{ branding: CompanyBranding }>(
    "SELECT branding FROM companies WHERE id = $1",
    [id]
  );
  if (!existing) {
    return NextResponse.json({ error: "Company not found" }, { status: 404 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const validationError = validateBranding(body);
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 422 });
  }

  // Merge: only update the keys present in the request body
  const allowed: (keyof CompanyBranding)[] = [
    "primaryColor", "accentColor", "bgColor", "logoUrl", "fontFamily", "companyName",
  ];
  const patch: Partial<CompanyBranding> = {};
  for (const key of allowed) {
    if (key in body) (patch as Record<string, unknown>)[key] = body[key];
  }

  const merged = { ...(existing.branding ?? {}), ...patch };

  await queryOne(
    `UPDATE companies
        SET branding   = $1::jsonb,
            updated_at = now()
      WHERE id = $2`,
    [JSON.stringify(merged), id]
  );

  return NextResponse.json({ branding: mergeBranding(merged as CompanyBranding) });
}
