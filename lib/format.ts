// Shared date/number formatting — always uses the browser's local timezone

const ISO_RE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?$/;

/** "20 Apr 2026, 5:00 PM" */
export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

/** "20 Apr 2026" */
export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    day: "2-digit", month: "short", year: "numeric",
  });
}

/** "20 Apr" — for chart axis labels */
export function fmtDateShort(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/** "5:00 PM" */
export function fmtTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

/** Detect if a string looks like an ISO timestamp and auto-format it */
export function autoFmtCell(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string" && ISO_RE.test(value)) {
    // Full datetime (has T) → show date + time; date-only → date only
    return value.includes("T") ? fmtDateTime(value) : fmtDate(value);
  }
  return String(value);
}

/** For chart X-axis tick formatter — detects and shortens ISO dates */
export function autoFmtAxisTick(value: unknown): string {
  if (typeof value === "string" && ISO_RE.test(value)) {
    return fmtDateShort(value);
  }
  return String(value ?? "");
}
