import { spawnSync } from "child_process";
import type { CompanyBranding } from "@/types/auth";

export type ExtractResult = {
  branding: Partial<CompanyBranding>;
  /** Human-readable summary of what was found */
  summary: string[];
  /** Fields we could not extract */
  missing: (keyof CompanyBranding)[];
};

// ---------------------------------------------------------------------------
// Shared regex helpers
// ---------------------------------------------------------------------------

const HEX_RE = /#([0-9A-Fa-f]{6})\b/g;

const PRIMARY_WORDS   = /primary|brand|main|base/i;
const ACCENT_WORDS    = /accent|highlight|call|action|cta/i;
const BG_WORDS        = /background|bg|dark|surface/i;
const SECONDARY_WORDS = /secondary/i;

const FONT_RE = /(?:primary\s+)?font[^:\n]*:\s*([A-Za-z][A-Za-z0-9 ,/\-]+)/i;
const NAME_RE = /brand\s+name[^:\n]*:\s*(.+)/i;

function labelBefore(text: string, matchIndex: number): string {
  const lineStart = text.lastIndexOf("\n", matchIndex);
  return text.slice(lineStart + 1, matchIndex).toLowerCase();
}

function colorsFromText(text: string): { label: string; hex: string }[] {
  const results: { label: string; hex: string }[] = [];
  HEX_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = HEX_RE.exec(text)) !== null) {
    results.push({ label: labelBefore(text, m.index), hex: `#${m[1].toUpperCase()}` });
  }
  return results;
}

function brandingFromText(text: string): Partial<CompanyBranding> {
  const colors = colorsFromText(text);

  // Two-pass: prefer explicit matches over fallback matches so that
  // "Accent Blue" wins over "Secondary Blue" even if secondary appears first.
  let primaryColor: string | undefined;
  let accentColor: string | undefined;
  let accentFallback: string | undefined; // secondary match
  let bgColor: string | undefined;

  for (const { label, hex } of colors) {
    if (!primaryColor && PRIMARY_WORDS.test(label))   primaryColor    = hex;
    else if (!accentColor && ACCENT_WORDS.test(label)) accentColor    = hex;
    else if (!bgColor     && BG_WORDS.test(label))     bgColor        = hex;
    else if (!accentFallback && SECONDARY_WORDS.test(label)) accentFallback = hex;
  }

  accentColor ??= accentFallback;

  const fontMatch   = FONT_RE.exec(text);
  const fontFamily  = fontMatch ? fontMatch[1].split(/[/,]/)[0].trim() : undefined;

  const nameMatch   = NAME_RE.exec(text);
  const companyName = nameMatch ? nameMatch[1].trim() : undefined;

  const branding: Partial<CompanyBranding> = {};
  if (primaryColor) branding.primaryColor = primaryColor;
  if (accentColor)  branding.accentColor  = accentColor;
  if (bgColor)      branding.bgColor      = bgColor;
  if (fontFamily)   branding.fontFamily   = fontFamily;
  if (companyName)  branding.companyName  = companyName;
  return branding;
}

function buildResult(branding: Partial<CompanyBranding>): ExtractResult {
  const ALL_KEYS: (keyof CompanyBranding)[] = [
    "primaryColor", "accentColor", "bgColor", "fontFamily", "companyName",
  ];
  const summary = Object.entries(branding).map(
    ([k, v]) => `${k} → ${String(v)}`
  );
  const missing = ALL_KEYS.filter((k) => branding[k] == null);
  return { branding, summary, missing };
}

// ---------------------------------------------------------------------------
// PDF extraction — uses system pdftotext (poppler-utils)
// ---------------------------------------------------------------------------

export function extractFromPdf(buffer: Buffer): ExtractResult {
  // pdftotext reads from stdin ("-") and writes to stdout ("-")
  const result = spawnSync("pdftotext", ["-", "-"], {
    input: buffer,
    maxBuffer: 10 * 1024 * 1024,
  });

  if (result.status !== 0 || !result.stdout) {
    return buildResult({});
  }

  const text = result.stdout.toString("utf8");
  return buildResult(brandingFromText(text));
}

// ---------------------------------------------------------------------------
// PPTX extraction — pure JS via jszip + XML regex
// ---------------------------------------------------------------------------
// OOXML theme color slots appear in this order in <a:clrScheme>:
//   dk1, lt1, dk2, lt2, accent1, accent2, accent3, accent4, accent5, accent6
// Most brand templates put the primary color in dk2 or accent1.

function extractSrgbAfter(xml: string, tagName: string): string | null {
  const tagIdx = xml.indexOf(`<a:${tagName}`);
  if (tagIdx === -1) return null;
  const slice = xml.slice(tagIdx, tagIdx + 400);
  const m = /srgbClr\s+val="([0-9A-Fa-f]{6})"/i.exec(slice);
  return m ? `#${m[1].toUpperCase()}` : null;
}

function extractFontFromTheme(xml: string): string | null {
  const majorIdx = xml.indexOf("<a:majorFont");
  if (majorIdx === -1) return null;
  const slice = xml.slice(majorIdx, majorIdx + 400);
  const m = /latin\s+typeface="([^"+][^"]*)"/i.exec(slice);
  return m ? m[1] : null;
}

export async function extractFromPptx(buffer: Buffer): Promise<ExtractResult> {
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(buffer);

  // Find the first theme XML file
  const themeKey = Object.keys(zip.files).find((f) =>
    /ppt\/theme\/theme\d+\.xml$/i.test(f)
  );
  if (!themeKey) return buildResult({});

  const xml = await zip.files[themeKey].async("string");

  const dk2    = extractSrgbAfter(xml, "dk2");
  const accent1 = extractSrgbAfter(xml, "accent1");
  const accent2 = extractSrgbAfter(xml, "accent2");
  const dk1    = extractSrgbAfter(xml, "dk1");
  const lt1    = extractSrgbAfter(xml, "lt1");

  const primaryColor = dk2    ?? accent1 ?? undefined;
  const accentColor  = dk2 ? (accent1 ?? undefined) : (accent2 ?? undefined);
  const bgColor      = (dk1 && isDark(dk1)) ? dk1
                     : (lt1 && isDark(lt1)) ? lt1
                     : undefined;
  const fontFamily   = extractFontFromTheme(xml) ?? undefined;

  return buildResult({
    ...(primaryColor && { primaryColor }),
    ...(accentColor  && { accentColor }),
    ...(bgColor      && { bgColor }),
    ...(fontFamily   && { fontFamily }),
  });
}

// ---------------------------------------------------------------------------
// Dispatcher
// ---------------------------------------------------------------------------

export async function extractBrandingFromFile(
  buffer: Buffer,
  mimeType: string,
  filename: string
): Promise<ExtractResult> {
  const isPdf  = mimeType === "application/pdf"  || filename.endsWith(".pdf");
  const isPptx =
    mimeType ===
      "application/vnd.openxmlformats-officedocument.presentationml.presentation" ||
    filename.endsWith(".pptx");

  if (isPdf)  return extractFromPdf(buffer);
  if (isPptx) return extractFromPptx(buffer);

  return buildResult({});
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function isDark(hex: string): boolean {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b < 128;
}
