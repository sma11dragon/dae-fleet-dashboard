import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { extractBrandingFromFile } from "@/lib/branding-extract";

type Params = { params: Promise<{ id: string }> };

const MAX_BYTES = 20 * 1024 * 1024; // 20 MB
const ALLOWED_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

// ── POST /api/companies/[id]/branding/extract ────────────────────────────────
// Accepts a multipart/form-data upload with a single file field "file".
// Extracts branding (colors, font, company name) from a PDF or PPTX.
// Returns proposed branding for the Super Admin to review — does NOT save.
// Accessible by SUPER_ADMIN only.

export async function POST(req: NextRequest, { params }: Params) {
  const session = await auth();
  if (!session?.user || session.user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // params is only referenced for symmetry with the parent route; extraction
  // is stateless and does not require the company to exist yet.
  void params;

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart/form-data" }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing file field" }, { status: 400 });
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: `File too large (max ${MAX_BYTES / 1024 / 1024} MB)` },
      { status: 413 }
    );
  }

  const mimeType = file.type;
  const filename  = file.name ?? "";

  const isPdf  = mimeType === "application/pdf"  || filename.endsWith(".pdf");
  const isPptx = mimeType === "application/vnd.openxmlformats-officedocument.presentationml.presentation"
              || filename.endsWith(".pptx");

  if (!isPdf && !isPptx) {
    return NextResponse.json(
      { error: "Unsupported file type. Upload a PDF or PPTX file." },
      { status: 415 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  try {
    const result = await extractBrandingFromFile(buffer, mimeType, filename);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[branding/extract] extraction failed:", err);
    return NextResponse.json(
      { error: "Could not extract branding from this file. Try manual entry." },
      { status: 422 }
    );
  }
}
