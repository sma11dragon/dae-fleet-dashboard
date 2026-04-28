"use client";

import { useEffect, useRef, useState } from "react";
import { Upload, Palette, RotateCcw, Check, AlertCircle, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { BrandingProvider } from "@/components/shared/BrandingProvider";
import { DAE_DEFAULTS } from "@/lib/branding";
import type { CompanyBranding } from "@/types/auth";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Company {
  id: string;
  name: string;
  type: string;
}

type Toast = { type: "success" | "error"; message: string } | null;

const FONTS = [
  "Inter", "Arial", "Helvetica", "Segoe UI", "Roboto",
  "Open Sans", "Lato", "Calibri", "Calibri Light", "Georgia",
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function isValidHex(v: string) {
  return /^#[0-9A-Fa-f]{6}$/.test(v);
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const [text, setText] = useState(value);

  // Keep text in sync if parent resets
  useEffect(() => { setText(value); }, [value]);

  function commitText(raw: string) {
    const v = raw.trim();
    if (isValidHex(v)) onChange(v);
    else setText(value); // revert
  }

  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={value}
          onChange={(e) => { onChange(e.target.value); setText(e.target.value); }}
          className="w-9 h-9 rounded-md cursor-pointer border border-border bg-transparent p-0.5"
        />
        <input
          type="text"
          value={text}
          maxLength={7}
          onChange={(e) => setText(e.target.value)}
          onBlur={(e) => commitText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && commitText(text)}
          className="w-28 rounded-md border border-border bg-background px-2 py-1.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[--brand-primary]"
        />
      </div>
    </div>
  );
}

function BrandPreview({ b, previewFooter }: { b: CompanyBranding; previewFooter: string }) {
  return (
    <BrandingProvider branding={b}>
      <div
        className="rounded-xl overflow-hidden border border-border shadow-md text-sm"
        style={{ fontFamily: b.fontFamily }}
      >
        {/* Sidebar strip */}
        <div className="flex h-48">
          <div
            className="w-14 flex flex-col items-center py-3 gap-3"
            style={{ background: b.primaryColor }}
          >
            {[...Array(5)].map((_, i) => (
              <div key={i} className="w-6 h-1.5 rounded-full bg-white/30" />
            ))}
          </div>

          {/* Main area */}
          <div className="flex-1 flex flex-col" style={{ background: b.bgColor }}>
            {/* Topbar */}
            <div
              className="h-8 flex items-center px-3 gap-2 border-b border-white/10"
              style={{ background: b.primaryColor }}
            >
              {b.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={b.logoUrl} alt="logo" className="h-4 w-auto object-contain" />
              ) : (
                <span className="text-white text-xs font-bold">{b.companyName}</span>
              )}
            </div>

            {/* Content mockup */}
            <div className="flex-1 p-3 flex flex-col gap-2">
              <div className="flex gap-2">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="flex-1 rounded-md h-10 bg-white/10" />
                ))}
              </div>
              <div className="rounded-md h-14 bg-white/10" />
              <div className="flex justify-end">
                <div
                  className="px-3 py-1 rounded-md text-white text-xs font-medium"
                  style={{ background: b.accentColor }}
                >
                  Save
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer label */}
        <div className="px-3 py-2 bg-card border-t border-border flex items-center justify-between">
          <span className="text-xs text-muted-foreground">{previewFooter}</span>
          <div className="flex items-center gap-1.5">
            {(["primaryColor", "accentColor", "bgColor"] as const).map((k) => (
              <span
                key={k}
                className="w-3 h-3 rounded-full border border-border"
                style={{ background: b[k] }}
                title={b[k]}
              />
            ))}
          </div>
        </div>
      </div>
    </BrandingProvider>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function BrandingEditor() {
  const t = useTranslations("BrandingEditor");
  const [companies, setCompanies]     = useState<Company[]>([]);
  const [selectedId, setSelectedId]   = useState<string>("");
  const [branding, setBranding]       = useState<CompanyBranding>(DAE_DEFAULTS);
  const [loadingData, setLoadingData] = useState(false);
  const [uploading, setUploading]     = useState(false);
  const [saving, setSaving]           = useState(false);
  const [toast, setToast]             = useState<Toast>(null);
  const [extractSummary, setExtractSummary] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  function showToast(msg: Toast) {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  }

  // Load company list
  useEffect(() => {
    fetch("/api/super/companies")
      .then((r) => r.json())
      .then((d) => setCompanies(d.companies ?? []));
  }, []);

  // Load branding when company changes
  useEffect(() => {
    if (!selectedId) return;
    setLoadingData(true);
    setExtractSummary([]);
    fetch(`/api/companies/${selectedId}/branding`)
      .then((r) => r.json())
      .then((d) => { if (d.branding) setBranding(d.branding); })
      .finally(() => setLoadingData(false));
  }, [selectedId]);

  async function handleFileUpload(file: File) {
    if (!selectedId) {
      showToast({ type: "error", message: t("toastNoCompany") });
      return;
    }
    setUploading(true);
    setExtractSummary([]);

    const form = new FormData();
    form.append("file", file);

    const res = await fetch(`/api/companies/${selectedId}/branding/extract`, {
      method: "POST",
      body: form,
    });
    const data = await res.json();
    setUploading(false);

    if (!res.ok) {
      showToast({ type: "error", message: data.error ?? t("toastExtractionFailed") });
      return;
    }

    // Merge extracted fields into current branding
    setBranding((prev) => ({ ...prev, ...data.branding }));
    setExtractSummary(data.summary ?? []);
    showToast({ type: "success", message: t("toastExtracted", { count: data.summary?.length ?? 0 }) });
  }

  async function handleSave() {
    if (!selectedId) return;
    setSaving(true);

    const res = await fetch(`/api/companies/${selectedId}/branding`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(branding),
    });
    const data = await res.json();
    setSaving(false);

    if (!res.ok) {
      showToast({ type: "error", message: data.error ?? t("toastSaveFailed") });
    } else {
      showToast({ type: "success", message: t("toastSaved") });
    }
  }

  function handleReset() {
    setBranding(DAE_DEFAULTS);
    setExtractSummary([]);
  }

  function setField<K extends keyof CompanyBranding>(key: K, val: CompanyBranding[K]) {
    setBranding((prev) => ({ ...prev, [key]: val }));
  }

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex items-center gap-2">
        <Palette className="w-5 h-5 text-muted-foreground" />
        <h2 className="text-lg font-semibold">{t("title")}</h2>
      </div>

      {/* Toast */}
      {toast && (
        <div className={`flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium
          ${toast.type === "success"
            ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
            : "bg-red-500/10 text-red-400 border border-red-500/20"}`}
        >
          {toast.type === "success"
            ? <Check className="w-4 h-4 shrink-0" />
            : <AlertCircle className="w-4 h-4 shrink-0" />}
          {toast.message}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_280px] gap-6">

        {/* ── Left: form ─────────────────────────────────────────────────── */}
        <div className="space-y-6">

          {/* Company selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              {t("companyLabel")}
            </label>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[--brand-primary]"
            >
              <option value="">{t("companyPlaceholder")}</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.type})
                </option>
              ))}
            </select>
          </div>

          {/* File upload */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              {t("uploadLabel")}
            </label>
            <div className="flex items-center gap-3">
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileUpload(f);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading || !selectedId}
                className="flex items-center gap-2 rounded-md border border-dashed border-border bg-muted/30 px-4 py-2 text-sm text-muted-foreground hover:bg-muted/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                {uploading
                  ? <Loader2 className="w-4 h-4 animate-spin" />
                  : <Upload className="w-4 h-4" />}
                {uploading ? t("uploadButtonExtracting") : t("uploadButton")}
              </button>
              <span className="text-xs text-muted-foreground">
                {t("uploadHint")}
              </span>
            </div>

            {/* Extraction summary */}
            {extractSummary.length > 0 && (
              <div className="mt-2 rounded-md bg-emerald-500/10 border border-emerald-500/20 px-3 py-2 space-y-0.5">
                <p className="text-xs font-medium text-emerald-400 mb-1">{t("extractedTitle")}</p>
                {extractSummary.map((s) => (
                  <p key={s} className="text-xs text-emerald-400/80 font-mono">{s}</p>
                ))}
              </div>
            )}
          </div>

          {/* ── Fields ──────────────────────────────────────────────────── */}
          {loadingData ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
              <Loader2 className="w-4 h-4 animate-spin" /> {t("loadingBranding")}
            </div>
          ) : (
            <div className="space-y-5">

              {/* Colors */}
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3">
                  {t("colorsSection")}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <ColorField
                    label={t("colorPrimary")}
                    value={branding.primaryColor}
                    onChange={(v) => setField("primaryColor", v)}
                  />
                  <ColorField
                    label={t("colorAccent")}
                    value={branding.accentColor}
                    onChange={(v) => setField("accentColor", v)}
                  />
                  <ColorField
                    label={t("colorBackground")}
                    value={branding.bgColor}
                    onChange={(v) => setField("bgColor", v)}
                  />
                </div>
              </div>

              {/* Font */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  {t("fontFamilyLabel")}
                </label>
                <div className="flex items-center gap-3">
                  <select
                    value={FONTS.includes(branding.fontFamily) ? branding.fontFamily : ""}
                    onChange={(e) => setField("fontFamily", e.target.value)}
                    className="rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[--brand-primary]"
                  >
                    {!FONTS.includes(branding.fontFamily) && (
                      <option value="">{branding.fontFamily} (custom)</option>
                    )}
                    {FONTS.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder={t("fontCustomPlaceholder")}
                    value={FONTS.includes(branding.fontFamily) ? "" : branding.fontFamily}
                    onChange={(e) => setField("fontFamily", e.target.value)}
                    className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[--brand-primary]"
                  />
                </div>
              </div>

              {/* Logo URL */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  {t("logoUrlLabel")}
                </label>
                <input
                  type="url"
                  placeholder="https://example.com/logo.png"
                  value={branding.logoUrl ?? ""}
                  onChange={(e) =>
                    setField("logoUrl", e.target.value || null)
                  }
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[--brand-primary]"
                />
                <p className="text-xs text-muted-foreground">
                  {t("logoUrlHint")}
                </p>
              </div>

              {/* Company name */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  {t("companyNameLabel")}
                </label>
                <input
                  type="text"
                  placeholder="Acme Corp"
                  maxLength={128}
                  value={branding.companyName}
                  onChange={(e) => setField("companyName", e.target.value)}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[--brand-primary]"
                />
              </div>

            </div>
          )}

          {/* Actions */}
          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !selectedId}
              className="flex items-center gap-2 rounded-md bg-[--brand-primary] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              {saving ? t("saveButtonSaving") : t("saveButton")}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="flex items-center gap-2 rounded-md border border-border px-4 py-2 text-sm text-muted-foreground hover:bg-muted/40 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              {t("resetButton")}
            </button>
          </div>

          <p className="text-xs text-muted-foreground">
            {t("savedNote")}
          </p>
        </div>

        {/* ── Right: live preview ────────────────────────────────────────── */}
        <div className="space-y-3">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            {t("previewLabel")}
          </p>
          <BrandPreview b={branding} previewFooter={t("previewFooter")} />
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t("previewDescription")}
          </p>
        </div>

      </div>
    </div>
  );
}
