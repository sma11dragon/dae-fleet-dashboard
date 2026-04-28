"use client";

import { useState, useEffect, useCallback } from "react";
import { useTranslations } from "next-intl";
import {
  Plug, RefreshCw, CheckCircle2, XCircle, AlertCircle,
  ChevronDown, ChevronRight,
  Loader2, Server, CreditCard, Landmark, Clock,
  ArrowUpRight, ArrowDownLeft,
} from "lucide-react";
import { AppleToggle } from "@/components/shared/AppleToggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InfoTooltip } from "@/components/shared/InfoTooltip";

// ─── Types ────────────────────────────────────────────────────────────────────

interface IntegrationConfig {
  integration: string;
  is_enabled: boolean;
  config: Record<string, string>;
  last_tested_at: string | null;
  last_test_status: string | null;
  last_test_message: string | null;
  updated_at: string;
}

interface LogEntry {
  integration: string;
  direction: string;
  status: string;
  error_message: string | null;
  duration_ms: number;
  created_at: string;
}

interface ApiData {
  configs: IntegrationConfig[];
  logs: LogEntry[];
  sapPendingCount: number;
}

interface TestResult {
  success: boolean;
  message: string;
  latency: number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtRelative(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-MY", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
  });
}

function StatusBadge({ enabled, testStatus }: { enabled: boolean; testStatus: string | null }) {
  const t = useTranslations("integrations");
  if (!enabled || !testStatus) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-muted/20 text-muted-foreground border border-border">
        <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground" />
        {t("notConfigured")}
      </span>
    );
  }
  if (testStatus === "success") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
        {t("connected")}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-red-500/15 text-red-400 border border-red-500/20">
      <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
      {t("error")}
    </span>
  );
}

function LogFeed({ logs }: { logs: LogEntry[] }) {
  const t = useTranslations("integrations");
  if (!logs.length) {
    return <p className="text-xs text-muted-foreground italic">{t("noEventsYet")}</p>;
  }
  return (
    <div className="space-y-1.5">
      {logs.slice(0, 5).map((l, i) => (
        <div key={i} className="flex items-center gap-2 text-xs">
          {l.direction === "inbound"
            ? <ArrowDownLeft className="w-3 h-3 text-[var(--dae-blue-400)] shrink-0" />
            : <ArrowUpRight className="w-3 h-3 text-purple-400 shrink-0" />}
          {l.status === "success"
            ? <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
            : <XCircle className="w-3 h-3 text-red-400 shrink-0" />}
          <span className="text-muted-foreground capitalize">{l.direction}</span>
          {l.status !== "success" && l.error_message && (
            <span className="text-red-400 truncate max-w-xs">{l.error_message}</span>
          )}
          <span className="text-muted-foreground/60 ml-auto shrink-0">{fmtRelative(l.created_at)}</span>
          {l.duration_ms && (
            <span className="text-muted-foreground/40 shrink-0">{l.duration_ms}ms</span>
          )}
        </div>
      ))}
    </div>
  );
}

// ─── Field Components ─────────────────────────────────────────────────────────

function Field({
  label, name, value, onChange, type = "text", placeholder = "", required = false,
}: {
  label: string; name: string; value: string;
  onChange: (name: string, val: string) => void;
  type?: string; placeholder?: string; required?: boolean;
}) {
  return (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}{required && <span className="text-red-400 ml-0.5">*</span>}</Label>
      <Input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(name, e.target.value)}
        className="h-8 text-sm bg-white/5 border-white/10 focus:border-primary/50"
      />
    </div>
  );
}

function SelectField({
  label, name, value, options, onChange,
}: {
  label: string; name: string; value: string;
  options: { value: string; label: string }[];
  onChange: (name: string, val: string) => void;
}) {
  return (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <select
        value={value}
        onChange={(e) => onChange(name, e.target.value)}
        className="w-full h-8 rounded-md border border-white/10 bg-white/5 px-3 text-sm text-foreground focus:outline-none focus:border-primary/50"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} className="bg-[#0A0F1E]">{o.label}</option>
        ))}
      </select>
    </div>
  );
}

// ─── Panel Wrapper ────────────────────────────────────────────────────────────

function IntegrationPanel({
  title, icon: Icon, description, tooltip,
  enabled, onToggle,
  testResult, testLoading, onTest,
  saveLoading, saveFlash, onSave,
  lastTestedAt, lastTestStatus,
  logs,
  children,
}: {
  title: string;
  icon: React.ElementType;
  description: string;
  tooltip: string;
  enabled: boolean;
  onToggle: () => void;
  testResult: TestResult | null;
  testLoading: boolean;
  onTest: () => void;
  saveLoading: boolean;
  saveFlash: boolean;
  onSave: () => void;
  lastTestedAt: string | null;
  lastTestStatus: string | null;
  logs: LogEntry[];
  children: React.ReactNode;
}) {
  const t = useTranslations("integrations");
  const tCommon = useTranslations("common");
  const [expanded, setExpanded] = useState(true);

  return (
    <div className="rounded-xl border border-white/8 bg-white/3 overflow-hidden">
      {/* Header */}
      <div
        className="flex items-center gap-3 px-5 py-4 cursor-pointer hover:bg-white/3 transition-colors"
        onClick={() => setExpanded((v) => !v)}
      >
        <div className="w-9 h-9 rounded-lg bg-primary/15 flex items-center justify-center shrink-0">
          <Icon className="w-4.5 h-4.5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-sm text-foreground">{title}</span>
            <InfoTooltip text={tooltip} />
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
        </div>
        <div className="flex items-center gap-3">
          <StatusBadge enabled={enabled} testStatus={lastTestStatus} />
          {lastTestedAt && (
            <span className="text-xs text-muted-foreground/50 hidden sm:block">
              {t("testedAgo", { ago: fmtRelative(lastTestedAt) })}
            </span>
          )}
          {expanded ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
        </div>
      </div>

      {/* Body */}
      {expanded && (
        <div className="border-t border-white/8 px-5 py-4 space-y-5">
          {/* Enable toggle */}
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-foreground">{t("enableIntegration")}</p>
              <p className="text-xs text-muted-foreground">{t("enableIntegrationDesc")}</p>
            </div>
            <AppleToggle on={enabled} onToggle={onToggle} />
          </div>

          {/* Config fields */}
          {children}

          {/* Action row */}
          <div className="flex items-center gap-3 pt-1">
            <Button
              size="sm"
              variant="outline"
              onClick={onTest}
              disabled={testLoading}
              className="border-white/15 text-sm"
            >
              {testLoading
                ? <><Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />{t("testing")}</>
                : t("testConnection")}
            </Button>
            <Button
              size="sm"
              onClick={onSave}
              disabled={saveLoading}
              className="text-sm"
            >
              {saveLoading
                ? <><Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />{t("saving")}</>
                : saveFlash
                  ? <><CheckCircle2 className="w-3.5 h-3.5 mr-1.5 text-emerald-400" />{t("saved")}</>
                  : t("save")}
            </Button>
          </div>

          {/* Test result */}
          {testResult && (
            <div className={`flex items-start gap-2 rounded-lg px-3 py-2.5 text-xs border ${
              testResult.success
                ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-300"
                : "bg-red-500/10 border-red-500/20 text-red-300"
            }`}>
              {testResult.success
                ? <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                : <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />}
              <span>{testResult.message}</span>
              {testResult.success && (
                <span className="ml-auto shrink-0 text-emerald-400/60">{testResult.latency}ms</span>
              )}
            </div>
          )}

          {/* Log feed */}
          {logs.length > 0 && (
            <div className="space-y-2 pt-1 border-t border-white/6">
              <p className="text-xs font-medium text-muted-foreground/70 uppercase tracking-wide">{t("recentEvents")}</p>
              <LogFeed logs={logs} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Sub-tabs ─────────────────────────────────────────────────────────────────

function SubTabs({
  tabs, active, onChange,
}: {
  tabs: { key: string; label: string }[];
  active: string;
  onChange: (k: string) => void;
}) {
  return (
    <div className="flex gap-1 p-1 rounded-lg bg-white/5 w-fit border border-white/8">
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          onClick={() => onChange(t.key)}
          className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
            active === t.key
              ? "bg-primary text-white"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

// Options are built inside the page component to allow translation

const DEFAULT_FORMS: Record<string, Record<string, string>> = {
  sap:     { rfc_url: "", system_id: "", client: "", username: "", password: "", sync_interval: "hourly", cost_center: "", gl_account: "" },
  fpx:     { merchant_id: "", api_key: "", environment: "sandbox" },
  duitnow: { merchant_id: "", merchant_name: "", api_key: "", environment: "sandbox" },
  tng:     { app_id: "", api_key: "", environment: "sandbox" },
  kpdn:    { api_url: "", api_key: "", company_reg: "", submission_format: "monthly" },
  lhdn:    { api_url: "", tin: "", client_id: "", client_secret: "", environment: "sandbox" },
};

export default function IntegrationsPage() {
  const t = useTranslations("integrations");
  const tCommon = useTranslations("common");

  const ENV_OPTIONS = [
    { value: "sandbox",    label: t("envSandbox") },
    { value: "production", label: t("envProduction") },
  ];
  const SYNC_OPTIONS = [
    { value: "realtime", label: t("syncRealtime") },
    { value: "15min",    label: t("sync15min") },
    { value: "hourly",   label: t("syncHourly") },
    { value: "daily",    label: t("syncDaily") },
  ];
  const SUBMISSION_OPTIONS = [
    { value: "monthly",   label: t("submitMonthly") },
    { value: "quarterly", label: t("submitQuarterly") },
  ];

  const [data, setData] = useState<ApiData | null>(null);
  const [loading, setLoading] = useState(true);

  const [forms, setForms] = useState<Record<string, Record<string, string>>>(DEFAULT_FORMS);
  const [enabled, setEnabled] = useState<Record<string, boolean>>({});
  const [testResults, setTestResults] = useState<Record<string, TestResult | null>>({});
  const [testLoading, setTestLoading] = useState<Record<string, boolean>>({});
  const [saveLoading, setSaveLoading] = useState<Record<string, boolean>>({});
  const [saveFlash, setSaveFlash] = useState<Record<string, boolean>>({});

  const [payTab, setPayTab] = useState("fpx");
  const [govTab, setGovTab] = useState("kpdn");

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/fleet/integrations");
      if (!res.ok) return;
      const json: ApiData = await res.json();
      setData(json);
      // Hydrate local state from loaded configs
      const newForms = { ...DEFAULT_FORMS };
      const newEnabled: Record<string, boolean> = {};
      for (const c of json.configs) {
        newForms[c.integration] = { ...DEFAULT_FORMS[c.integration], ...c.config };
        newEnabled[c.integration] = c.is_enabled;
      }
      setForms(newForms);
      setEnabled(newEnabled);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  function setField(integration: string, name: string, val: string) {
    setForms((f) => ({ ...f, [integration]: { ...f[integration], [name]: val } }));
  }

  async function handleTest(integration: string) {
    setTestLoading((s) => ({ ...s, [integration]: true }));
    setTestResults((s) => ({ ...s, [integration]: null }));
    try {
      const res = await fetch(`/api/fleet/integrations/${integration}/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: forms[integration] }),
      });
      const json: TestResult = await res.json();
      setTestResults((s) => ({ ...s, [integration]: json }));
      // Refresh logs after test
      fetchData();
    } finally {
      setTestLoading((s) => ({ ...s, [integration]: false }));
    }
  }

  async function handleSave(integration: string) {
    setSaveLoading((s) => ({ ...s, [integration]: true }));
    try {
      await fetch(`/api/fleet/integrations/${integration}/config`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_enabled: enabled[integration] ?? false, config: forms[integration] }),
      });
      setSaveFlash((s) => ({ ...s, [integration]: true }));
      setTimeout(() => setSaveFlash((s) => ({ ...s, [integration]: false })), 2000);
    } finally {
      setSaveLoading((s) => ({ ...s, [integration]: false }));
    }
  }

  function toggleEnabled(integration: string) {
    setEnabled((s) => ({ ...s, [integration]: !s[integration] }));
  }

  // Helper to get config from loaded data
  function getConfig(integration: string): IntegrationConfig | undefined {
    return data?.configs.find((c) => c.integration === integration);
  }

  function getTestResult(integration: string) { return testResults[integration] ?? null; }
  function getLogs(integration: string) { return data?.logs.filter((l) => l.integration === integration) ?? []; }

  // ─── KPI calculations ──────────────────────────────────────────────────────
  const configuredCount = data?.configs.filter((c) => c.is_enabled && c.last_test_status === "success").length ?? 0;
  const allLogs = data?.logs ?? [];
  const lastSuccess = allLogs.find((l) => l.status === "success");
  const failedRecent = allLogs.filter((l) => l.status === "failed" && Date.now() - new Date(l.created_at).getTime() < 7 * 86400000).length;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Plug className="w-6 h-6 text-primary" />
            {t("pageTitle")}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {t("pageSubtitle")}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchData} className="border-white/15">
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
          {tCommon("refresh")}
        </Button>
      </div>

      {/* KPI bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            labelKey: "kpiActiveIntegrations",
            value: `${configuredCount} / 6`,
            tooltipKey: "kpiActiveIntegrationsTooltip",
            icon: CheckCircle2,
            color: "text-emerald-400",
          },
          {
            labelKey: "kpiLastSync",
            value: lastSuccess ? fmtRelative(lastSuccess.created_at) : "—",
            tooltipKey: "kpiLastSyncTooltip",
            icon: Clock,
            color: "text-[var(--dae-blue-400)]",
          },
          {
            labelKey: "kpiSapPending",
            value: String(data?.sapPendingCount ?? 0),
            tooltipKey: "kpiSapPendingTooltip",
            icon: Server,
            color: data?.sapPendingCount ? "text-amber-400" : "text-muted-foreground",
          },
          {
            labelKey: "kpiFailedEvents",
            value: String(failedRecent),
            tooltipKey: "kpiFailedEventsTooltip",
            icon: XCircle,
            color: failedRecent > 0 ? "text-red-400" : "text-muted-foreground",
          },
        ].map((kpi) => (
          <div key={kpi.labelKey} className="rounded-xl border border-white/8 bg-white/3 p-4 flex items-center gap-3">
            <kpi.icon className={`w-5 h-5 shrink-0 ${kpi.color}`} />
            <div>
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                {t(kpi.labelKey as Parameters<typeof t>[0])}
                <InfoTooltip text={t(kpi.tooltipKey as Parameters<typeof t>[0])} />
              </p>
              <p className="text-xl font-bold text-foreground leading-tight mt-0.5">{kpi.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Panel 1: SAP S/4HANA ────────────────────────────────────────────── */}
      <IntegrationPanel
        title={t("sapTitle")}
        icon={Server}
        description={t("sapDesc")}
        tooltip={t("sapTooltip")}
        enabled={enabled["sap"] ?? false}
        onToggle={() => toggleEnabled("sap")}
        testResult={getTestResult("sap")}
        testLoading={testLoading["sap"] ?? false}
        onTest={() => handleTest("sap")}
        saveLoading={saveLoading["sap"] ?? false}
        saveFlash={saveFlash["sap"] ?? false}
        onSave={() => handleSave("sap")}
        lastTestedAt={getConfig("sap")?.last_tested_at ?? null}
        lastTestStatus={enabled["sap"] ? (getConfig("sap")?.last_test_status ?? null) : null}
        logs={getLogs("sap")}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <Field label={t("rfcUrl")} name="rfc_url" value={forms.sap?.rfc_url ?? ""} onChange={(n, v) => setField("sap", n, v)} placeholder="https://sap-host:8443" required />
          </div>
          <Field label={t("systemId")} name="system_id" value={forms.sap?.system_id ?? ""} onChange={(n, v) => setField("sap", n, v)} placeholder="P01" required />
          <Field label={t("clientLabel")} name="client" value={forms.sap?.client ?? ""} onChange={(n, v) => setField("sap", n, v)} placeholder="100" required />
          <Field label={t("usernameLabel")} name="username" value={forms.sap?.username ?? ""} onChange={(n, v) => setField("sap", n, v)} placeholder="FLEETADMIN" required />
          <Field label={t("passwordLabel")} name="password" value={forms.sap?.password ?? ""} onChange={(n, v) => setField("sap", n, v)} type="password" placeholder="••••••••" />
          <SelectField label={t("syncInterval")} name="sync_interval" value={forms.sap?.sync_interval ?? "hourly"} options={SYNC_OPTIONS} onChange={(n, v) => setField("sap", n, v)} />
          <Field label={t("costCenter")} name="cost_center" value={forms.sap?.cost_center ?? ""} onChange={(n, v) => setField("sap", n, v)} placeholder="CC-FLEET-001" />
          <Field label={t("glAccount")} name="gl_account" value={forms.sap?.gl_account ?? ""} onChange={(n, v) => setField("sap", n, v)} placeholder="470000" />
        </div>
      </IntegrationPanel>

      {/* ── Panel 2: Payment Gateway ─────────────────────────────────────────── */}
      {(() => {
        const activeGw = payTab;
        const isEnabled = enabled[activeGw] ?? false;
        const cfg = getConfig(activeGw);
        return (
          <IntegrationPanel
            title={t("paymentTitle")}
            icon={CreditCard}
            description={t("paymentDesc")}
            tooltip={t("paymentTooltip")}
            enabled={isEnabled}
            onToggle={() => toggleEnabled(activeGw)}
            testResult={getTestResult(activeGw)}
            testLoading={testLoading[activeGw] ?? false}
            onTest={() => handleTest(activeGw)}
            saveLoading={saveLoading[activeGw] ?? false}
            saveFlash={saveFlash[activeGw] ?? false}
            onSave={() => handleSave(activeGw)}
            lastTestedAt={cfg?.last_tested_at ?? null}
            lastTestStatus={isEnabled ? (cfg?.last_test_status ?? null) : null}
            logs={getLogs(activeGw)}
          >
            <SubTabs
              tabs={[
                { key: "fpx",     label: "FPX" },
                { key: "duitnow", label: "DuitNow" },
                { key: "tng",     label: "Touch 'n Go" },
              ]}
              active={payTab}
              onChange={setPayTab}
            />

            {payTab === "fpx" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label={t("merchantId")} name="merchant_id" value={forms.fpx?.merchant_id ?? ""} onChange={(n, v) => setField("fpx", n, v)} placeholder="KLE20240301" required />
                <Field label={t("apiKey")} name="api_key" value={forms.fpx?.api_key ?? ""} onChange={(n, v) => setField("fpx", n, v)} type="password" placeholder="••••••••" required />
                <SelectField label={t("environmentLabel")} name="environment" value={forms.fpx?.environment ?? "sandbox"} options={ENV_OPTIONS} onChange={(n, v) => setField("fpx", n, v)} />
              </div>
            )}

            {payTab === "duitnow" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label={t("merchantId")} name="merchant_id" value={forms.duitnow?.merchant_id ?? ""} onChange={(n, v) => setField("duitnow", n, v)} placeholder="DN-FLEET-001" required />
                <Field label={t("merchantName")} name="merchant_name" value={forms.duitnow?.merchant_name ?? ""} onChange={(n, v) => setField("duitnow", n, v)} placeholder="KL Express Sdn Bhd" />
                <Field label={t("apiKey")} name="api_key" value={forms.duitnow?.api_key ?? ""} onChange={(n, v) => setField("duitnow", n, v)} type="password" placeholder="••••••••" required />
                <SelectField label={t("environmentLabel")} name="environment" value={forms.duitnow?.environment ?? "sandbox"} options={ENV_OPTIONS} onChange={(n, v) => setField("duitnow", n, v)} />
              </div>
            )}

            {payTab === "tng" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label={t("appId")} name="app_id" value={forms.tng?.app_id ?? ""} onChange={(n, v) => setField("tng", n, v)} placeholder="TNG-APP-XXXX" required />
                <Field label={t("apiKey")} name="api_key" value={forms.tng?.api_key ?? ""} onChange={(n, v) => setField("tng", n, v)} type="password" placeholder="••••••••" required />
                <SelectField label={t("environmentLabel")} name="environment" value={forms.tng?.environment ?? "sandbox"} options={ENV_OPTIONS} onChange={(n, v) => setField("tng", n, v)} />
              </div>
            )}
          </IntegrationPanel>
        );
      })()}

      {/* ── Panel 3: Government API ──────────────────────────────────────────── */}
      {(() => {
        const activeGov = govTab;
        const isEnabled = enabled[activeGov] ?? false;
        const cfg = getConfig(activeGov);
        return (
          <IntegrationPanel
            title={t("govTitle")}
            icon={Landmark}
            description={t("govDesc")}
            tooltip={t("govTooltip")}
            enabled={isEnabled}
            onToggle={() => toggleEnabled(activeGov)}
            testResult={getTestResult(activeGov)}
            testLoading={testLoading[activeGov] ?? false}
            onTest={() => handleTest(activeGov)}
            saveLoading={saveLoading[activeGov] ?? false}
            saveFlash={saveFlash[activeGov] ?? false}
            onSave={() => handleSave(activeGov)}
            lastTestedAt={cfg?.last_tested_at ?? null}
            lastTestStatus={isEnabled ? (cfg?.last_test_status ?? null) : null}
            logs={getLogs(activeGov)}
          >
            <SubTabs
              tabs={[
                { key: "kpdn", label: "KPDN" },
                { key: "lhdn", label: "LHDN" },
              ]}
              active={govTab}
              onChange={setGovTab}
            />

            {govTab === "kpdn" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <Field label={t("apiEndpoint")} name="api_url" value={forms.kpdn?.api_url ?? ""} onChange={(n, v) => setField("kpdn", n, v)} placeholder="https://api.kpdn.gov.my/v2" required />
                </div>
                <Field label={t("apiKey")} name="api_key" value={forms.kpdn?.api_key ?? ""} onChange={(n, v) => setField("kpdn", n, v)} type="password" placeholder="••••••••" required />
                <Field label={t("companyReg")} name="company_reg" value={forms.kpdn?.company_reg ?? ""} onChange={(n, v) => setField("kpdn", n, v)} placeholder="199901012345" required />
                <SelectField label={t("submissionFormat")} name="submission_format" value={forms.kpdn?.submission_format ?? "monthly"} options={SUBMISSION_OPTIONS} onChange={(n, v) => setField("kpdn", n, v)} />
              </div>
            )}

            {govTab === "lhdn" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <Field label={t("apiEndpoint")} name="api_url" value={forms.lhdn?.api_url ?? ""} onChange={(n, v) => setField("lhdn", n, v)} placeholder="https://preprod-api.myinvois.hasil.gov.my" required />
                </div>
                <Field label={t("tin")} name="tin" value={forms.lhdn?.tin ?? ""} onChange={(n, v) => setField("lhdn", n, v)} placeholder="C12345678901" required />
                <Field label={t("clientId")} name="client_id" value={forms.lhdn?.client_id ?? ""} onChange={(n, v) => setField("lhdn", n, v)} type="password" placeholder="••••••••" required />
                <Field label={t("clientSecret")} name="client_secret" value={forms.lhdn?.client_secret ?? ""} onChange={(n, v) => setField("lhdn", n, v)} type="password" placeholder="••••••••" required />
                <SelectField label={t("environmentLabel")} name="environment" value={forms.lhdn?.environment ?? "sandbox"} options={ENV_OPTIONS} onChange={(n, v) => setField("lhdn", n, v)} />
              </div>
            )}
          </IntegrationPanel>
        );
      })()}

      {/* Demo notice */}
      <div className="flex items-center gap-2 text-xs text-amber-400/80 bg-amber-400/8 border border-amber-400/15 rounded-lg px-4 py-2.5">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        <span>{t("demoNotice")}</span>
      </div>
    </div>
  );
}
