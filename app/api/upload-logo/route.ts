import { NextRequest, NextResponse } from "next/server";
import { writeFile } from "fs/promises";
import path from "path";
import sharp from "sharp";

const MAX_SIZE = 5 * 1024 * 1024; // 5MB
const OUTPUT_SIZE = 256; // px — normalized square canvas

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const file = form.get("logo") as File | null;
  const companyId = form.get("companyId") as string | null;

  if (!file) return NextResponse.json({ error: "No file provided" }, { status: 400 });
  if (file.size > MAX_SIZE) return NextResponse.json({ error: "File too large (max 5MB)" }, { status: 400 });
  if (!file.type.startsWith("image/")) return NextResponse.json({ error: "Must be an image" }, { status: 400 });

  const buffer = Buffer.from(await file.arrayBuffer());
  const filename = `logo-${companyId ?? "company"}-${Date.now()}.png`;
  const outputPath = path.join(process.cwd(), "public", "uploads", filename);

  // Auto-scale: fit inside OUTPUT_SIZE × OUTPUT_SIZE, preserve aspect ratio, transparent bg
  await sharp(buffer)
    .resize(OUTPUT_SIZE, OUTPUT_SIZE, { fit: "inside", withoutEnlargement: true })
    .png()
    .toFile(outputPath);

  return NextResponse.json({ url: `/uploads/${filename}` });
}
