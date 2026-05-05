"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  Bot, Send, Loader2, BarChart3, Table2, MessageSquare,
  Sparkles, RefreshCw, ThumbsUp, ThumbsDown, Code2,
  ChevronDown, ChevronUp, Settings2, Key, CheckCircle2,
  XCircle, AlertTriangle, Trash2, Zap, Crown, Info,
} from "lucide-react";
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import type { AIResponse, ChartConfig } from "@/lib/ai";
import { autoFmtCell, autoFmtAxisTick } from "@/lib/format";
import { useTranslations } from "next-intl";

// ─── Constants ────────────────────────────────────────────────────────────────

// English queries sent to the API — display text is translated via chip0–chip9 keys
const CHIP_QUERIES = [
  "Show daily fuel spend this week",
  "Top 5 drivers by total fuel spend",
  "Which vehicles used RON97 last month?",
  "Show fuel volume breakdown by type",
  "List all flagged anomalous transactions",
  "Compare this month's spend vs last month",
  "Which drivers have the highest avg liters per fill?",
  "Show spend trend over last 30 days",
  "List vehicles with fuel level below 30%",
  "Show benchmark scores over last 6 months",
] as const;

const CHART_COLORS = ["#3B82F6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#06B6D4"];

// PROVIDERS and its labels are built inside AISettingsTab to use useTranslations

const OPENROUTER_MODELS = [
  { value: "deepseek/deepseek-chat",         label: "DeepSeek Chat (fast, cheap)" },
  { value: "openai/gpt-4o",                  label: "GPT-4o" },
  { value: "openai/gpt-4o-mini",             label: "GPT-4o Mini (fast)" },
  { value: "anthropic/claude-3.5-sonnet",    label: "Claude 3.5 Sonnet" },
  { value: "anthropic/claude-3-haiku",       label: "Claude 3 Haiku (fast)" },
  { value: "google/gemini-pro-1.5",          label: "Gemini Pro 1.5" },
  { value: "x-ai/grok-3-beta",              label: "Grok 3" },
  { value: "qwen/qwen-2.5-72b-instruct",    label: "Qwen 2.5 72B" },
  { value: "moonshot/moonshot-v1-8k",        label: "Kimi (Moonshot)" },
  { value: "custom",                         label: "Custom model name…" },
];

const OPENAI_MODELS = [
  { value: "gpt-4o",       label: "GPT-4o" },
  { value: "gpt-4o-mini",  label: "GPT-4o Mini" },
  { value: "gpt-4-turbo",  label: "GPT-4 Turbo" },
  { value: "o1-mini",      label: "o1 Mini" },
];

// ─── Types ────────────────────────────────────────────────────────────────────

interface Message {
  id: string;
  role: "user" | "assistant";
  text?: string;
  response?: AIResponse & { logId?: string; isRateLimited?: boolean; usedToday?: number; dailyLimit?: number };
  loading?: boolean;
  error?: string;
  feedback?: "up" | "down" | null;
  showSQL?: boolean;
}

interface AIConfig {
  tier: "starter" | "pro" | "enterprise";
  apiProvider: string;
  modelName: string | null;
  customBaseUrl: string | null;
  maskedKey: string | null;
  dailyQueryLimit: number;
  usedToday: number;
  keyLastTestedAt: string | null;
  keyTestOk: boolean | null;
}

// ─── Chart renderer ───────────────────────────────────────────────────────────

function ChartRenderer({ data, config }: { data: Record<string, unknown>[]; config: ChartConfig }) {
  const { chartType, xKey, yKey, title } = config;
  const tCommon = useTranslations("common");
  const fmtVal = (v: unknown) =>
    typeof v === "number" ? (v > 999 ? `${tCommon("currencyCode")} ${v.toLocaleString()}` : String(v)) : autoFmtCell(v);

  return (
    <div className="mt-3">
      <p className="text-xs text-muted-foreground mb-2 font-medium">{title}</p>
      <ResponsiveContainer width="100%" height={220}>
        {chartType === "pie" ? (
          <PieChart>
            <Pie data={data} dataKey={yKey} nameKey={xKey} cx="50%" cy="50%" outerRadius={80}
              label={({ name, percent }: { name?: string; percent?: number }) => `${name ?? ""} ${((percent ?? 0) * 100).toFixed(0)}%`}>
              {data.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
            </Pie>
            <Tooltip formatter={(v) => fmtVal(v)} />
          </PieChart>
        ) : chartType === "line" ? (
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e2a3a" />
            <XAxis dataKey={xKey} tick={{ fontSize: 11, fill: "#64748b" }} tickFormatter={autoFmtAxisTick} />
            <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
            <Tooltip formatter={(v) => fmtVal(v)} />
            <Line type="monotone" dataKey={yKey} stroke="#3B82F6" strokeWidth={2} dot={false} />
          </LineChart>
        ) : chartType === "area" ? (
          <AreaChart data={data}>
            <defs>
              <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e2a3a" />
            <XAxis dataKey={xKey} tick={{ fontSize: 11, fill: "#64748b" }} tickFormatter={autoFmtAxisTick} />
            <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
            <Tooltip formatter={(v) => fmtVal(v)} />
            <Area type="monotone" dataKey={yKey} stroke="#3B82F6" fill="url(#areaGrad)" strokeWidth={2} />
          </AreaChart>
        ) : (
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e2a3a" />
            <XAxis dataKey={xKey} tick={{ fontSize: 11, fill: "#64748b" }} tickFormatter={autoFmtAxisTick} />
            <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
            <Tooltip formatter={(v) => fmtVal(v)} />
            <Bar dataKey={yKey} fill="#3B82F6" radius={[4, 4, 0, 0]} />
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

function TableRenderer({ data }: { data: Record<string, unknown>[] }) {
  if (!data.length) return null;
  const keys = Object.keys(data[0]);
  return (
    <div className="mt-3 overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-xs">
        <thead>
          <tr className="bg-muted/50">
            {keys.map(k => (
              <th key={k} className="px-3 py-2 text-left font-medium text-muted-foreground capitalize whitespace-nowrap">
                {k.replace(/_/g, " ")}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, i) => (
            <tr key={i} className="border-t border-border hover:bg-muted/20">
              {keys.map(k => (
                <td key={k} className="px-3 py-2 text-foreground whitespace-nowrap">{autoFmtCell(row[k])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TypeIcon({ type }: { type: AIResponse["type"] }) {
  if (type === "chart") return <BarChart3 className="w-3.5 h-3.5 text-[var(--dae-blue-400)]" />;
  if (type === "table") return <Table2 className="w-3.5 h-3.5 text-green-400" />;
  return <MessageSquare className="w-3.5 h-3.5 text-purple-400" />;
}

// ─── Settings tab ─────────────────────────────────────────────────────────────

function AISettingsTab() {
  const t = useTranslations("ai");
  const [config, setConfig]           = useState<AIConfig | null>(null);
  const [loading, setLoading]         = useState(true);
  const [provider, setProvider]       = useState("openrouter");
  const [modelSel, setModelSel]       = useState("deepseek/deepseek-chat");
  const [customModel, setCustomModel] = useState("");
  const [customUrl, setCustomUrl]     = useState("");
  const [apiKey, setApiKey]           = useState("");
  const [testing, setTesting]         = useState(false);
  const [saving, setSaving]           = useState(false);
  const [removing, setRemoving]       = useState(false);
  const [testResult, setTestResult]   = useState<{ ok: boolean; error?: string } | null>(null);
  const [saved, setSaved]             = useState(false);

  const PROVIDERS_LIST = [
    { value: "openrouter", label: t("providerOpenRouter"), placeholder: "sk-or-v1-..." },
    { value: "openai",     label: t("providerOpenAI"),     placeholder: "sk-proj-..." },
    { value: "custom",     label: t("providerCustom"),     placeholder: "sk-..." },
  ];

  const BYOK_BENEFITS = ["byok0", "byok1", "byok2", "byok3"] as const;

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/fleet/ai/config");
      const data = await res.json() as AIConfig;
      setConfig(data);
      if (data.apiProvider) setProvider(data.apiProvider);
      if (data.modelName)   setModelSel(data.modelName);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadConfig(); }, [loadConfig]);

  async function testConnection() {
    if (!apiKey.trim()) return;
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/fleet/ai/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "test", apiKey, apiProvider: provider,
          modelName: modelSel === "custom" ? customModel : modelSel,
          customBaseUrl: customUrl || undefined,
        }),
      });
      const data = await res.json() as { ok: boolean; error?: string };
      setTestResult(data);
    } finally {
      setTesting(false);
    }
  }

  async function saveConfig() {
    if (!apiKey.trim()) return;
    setSaving(true);
    try {
      await fetch("/api/fleet/ai/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save", apiKey, apiProvider: provider,
          modelName: modelSel === "custom" ? customModel : modelSel,
          customBaseUrl: customUrl || undefined,
        }),
      });
      setSaved(true);
      setApiKey("");
      await loadConfig();
      setTimeout(() => setSaved(false), 3000);
    } finally {
      setSaving(false);
    }
  }

  async function removeKey() {
    if (!confirm(t("removeConfirm"))) return;
    setRemoving(true);
    try {
      await fetch("/api/fleet/ai/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "remove" }),
      });
      await loadConfig();
    } finally {
      setRemoving(false);
    }
  }

  const models = provider === "openai" ? OPENAI_MODELS : OPENROUTER_MODELS;
  const selectedProvider = PROVIDERS_LIST.find(p => p.value === provider);

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
    </div>
  );

  const usedToday = config?.usedToday ?? 0;
  const limit     = config?.dailyQueryLimit ?? 20;
  const pct       = Math.min((usedToday / limit) * 100, 100);
  const isPro     = config?.tier === "pro" || config?.tier === "enterprise";

  return (
    <div className="max-w-2xl mx-auto px-6 py-6 space-y-6">

      {/* Current plan */}
      <div className="bg-card border border-border rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-foreground">{t("currentPlan")}</h2>
          {isPro ? (
            <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-400/10 text-amber-400 text-xs font-semibold border border-amber-400/20">
              <Crown className="w-3.5 h-3.5" /> {t("proBadge")}
            </span>
          ) : (
            <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[rgba(76,132,255,0.10)] text-[var(--dae-blue-400)] text-xs font-semibold border border-[rgba(76,132,255,0.20)]">
              <Zap className="w-3.5 h-3.5" /> {t("starterBadge")}
            </span>
          )}
        </div>

        {!isPro && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{t("queriesToday")}</span>
              <span className={usedToday >= limit ? "text-red-400 font-medium" : ""}>{usedToday} / {limit}</span>
            </div>
            <div className="h-2 rounded-full bg-muted overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${pct >= 90 ? "bg-red-400" : pct >= 60 ? "bg-amber-400" : "bg-primary"}`}
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground/60">{t("resetsDaily")}</p>
          </div>
        )}

        {isPro && config?.maskedKey && (
          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <Key className="w-4 h-4 text-muted-foreground" />
              <span className="font-mono text-muted-foreground">{config.maskedKey}</span>
              {config.keyTestOk === true  && <CheckCircle2 className="w-4 h-4 text-green-400" />}
              {config.keyTestOk === false && <XCircle      className="w-4 h-4 text-red-400"   />}
            </div>
            <p className="text-xs text-muted-foreground">
              {t("provider")}: <span className="text-foreground">{config.apiProvider}</span>
              {config.modelName && <> · {t("model")}: <span className="text-foreground">{config.modelName}</span></>}
              {config.keyLastTestedAt && (
                <> · {t("testedDate", { date: new Date(config.keyLastTestedAt).toLocaleDateString() })}</>
              )}
            </p>
            <button onClick={() => void removeKey()} disabled={removing}
              className="flex items-center gap-1.5 text-xs text-red-400 hover:text-red-300 transition-colors mt-2 disabled:opacity-50">
              {removing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
              {removing ? t("removing") : t("removeKey")}
            </button>
          </div>
        )}
      </div>

      {/* Add / update key */}
      <div className="bg-card border border-border rounded-xl p-5 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-foreground">{isPro ? t("updateApiKey") : t("upgradeProTitle")}</h2>
          <p className="text-xs text-muted-foreground mt-1">
            {isPro ? t("updateKeyDesc") : t("upgradeProDesc")}
          </p>
        </div>

        {/* Provider */}
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">{t("aiProvider")}</label>
          <select value={provider} onChange={e => { setProvider(e.target.value); setModelSel(e.target.value === "openai" ? "gpt-4o" : "deepseek/deepseek-chat"); }}
            className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground outline-none focus:border-primary transition-colors">
            {PROVIDERS_LIST.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </div>

        {/* Model */}
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">{t("model")}</label>
          <select value={modelSel} onChange={e => setModelSel(e.target.value)}
            className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground outline-none focus:border-primary transition-colors">
            {models.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
          {modelSel === "custom" && (
            <input value={customModel} onChange={e => setCustomModel(e.target.value)}
              placeholder="e.g. mistralai/mistral-7b-instruct"
              className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground outline-none focus:border-primary transition-colors mt-1" />
          )}
        </div>

        {/* Custom base URL */}
        {provider === "custom" && (
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">{t("baseUrl")}</label>
            <input value={customUrl} onChange={e => setCustomUrl(e.target.value)}
              placeholder="https://your-api.com/v1"
              className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground outline-none focus:border-primary transition-colors" />
          </div>
        )}

        {/* API Key input */}
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">{t("apiKey")}</label>
          <div className="flex gap-2">
            <input
              type="password"
              value={apiKey}
              onChange={e => { setApiKey(e.target.value); setTestResult(null); }}
              placeholder={selectedProvider?.placeholder ?? "sk-..."}
              className="flex-1 bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground outline-none focus:border-primary transition-colors font-mono"
            />
            <button onClick={() => void testConnection()} disabled={!apiKey.trim() || testing}
              className="px-3 py-2 rounded-lg border border-border text-sm text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-40 whitespace-nowrap">
              {testing ? <Loader2 className="w-4 h-4 animate-spin" /> : t("testBtn")}
            </button>
          </div>

          {testResult && (
            <div className={`flex items-center gap-2 text-xs mt-1 ${testResult.ok ? "text-green-400" : "text-red-400"}`}>
              {testResult.ok
                ? <><CheckCircle2 className="w-3.5 h-3.5" /> {t("connectionOk")}</>
                : <><XCircle className="w-3.5 h-3.5" /> {testResult.error ?? t("connectionFailed")}</>}
            </div>
          )}
        </div>

        <button onClick={() => void saveConfig()} disabled={!apiKey.trim() || saving}
          className="w-full py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-40 transition-colors flex items-center justify-center gap-2">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : saved ? <CheckCircle2 className="w-4 h-4" /> : <Key className="w-4 h-4" />}
          {saved ? t("savedBtn") : saving ? t("savingBtn") : isPro ? t("updateKey") : t("saveUpgradePro")}
        </button>

        {/* Why BYOK */}
        {!isPro && (
          <div className="border border-border rounded-lg p-3 space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">{t("byokTitle")}</p>
            {BYOK_BENEFITS.map(key => (
              <div key={key} className="flex items-start gap-2 text-xs text-muted-foreground">
                <CheckCircle2 className="w-3.5 h-3.5 text-green-400 mt-0.5 shrink-0" />
                {t(key)}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Warning banner */}
      <div className="flex items-start gap-2 text-xs text-amber-400/80 bg-amber-400/5 border border-amber-400/10 rounded-lg p-3">
        <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
        {t("securityWarning")}
      </div>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function AIAssistantPage() {
  const t = useTranslations("ai");
  const [tab, setTab]           = useState<"chat" | "settings">("chat");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput]       = useState("");
  const [sending, setSending]   = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef  = useRef<HTMLInputElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function send(text: string) {
    if (!text.trim() || sending) return;
    setSending(true);
    setInput("");

    const userMsg: Message    = { id: crypto.randomUUID(), role: "user", text };
    const loadingMsg: Message = { id: crypto.randomUUID(), role: "assistant", loading: true };
    setMessages(prev => [...prev, userMsg, loadingMsg]);

    try {
      const res = await fetch("/api/fleet/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      const data = await res.json() as AIResponse & { error?: string; logId?: string; isRateLimited?: boolean; usedToday?: number; dailyLimit?: number };
      if (!res.ok || data.error) throw new Error(data.error ?? "Unknown error");

      setMessages(prev =>
        prev.map(m => m.loading ? { ...m, loading: false, response: data, feedback: null, showSQL: false } : m)
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : t("errorResponse");
      setMessages(prev => prev.map(m => m.loading ? { ...m, loading: false, error: msg } : m));
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  }

  async function submitFeedback(msgId: string, thumbsUp: boolean, logId?: string) {
    setMessages(prev => prev.map(m => m.id === msgId ? { ...m, feedback: thumbsUp ? "up" : "down" } : m));
    if (!logId) return;
    await fetch("/api/fleet/ai/feedback", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ logId, thumbsUp }),
    });
  }

  function toggleSQL(msgId: string) {
    setMessages(prev => prev.map(m => m.id === msgId ? { ...m, showSQL: !m.showSQL } : m));
  }

  function handleKey(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(input); }
  }

  const isEmpty = messages.length === 0;

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] max-h-[calc(100vh-4rem)]">

      {/* Header + tabs */}
      <div className="shrink-0 px-6 py-3 border-b border-border">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center">
              <Bot className="w-4 h-4 text-primary" />
            </div>
            <div>
              <h1 className="text-base font-semibold text-foreground">{t("title")}</h1>
              <p className="text-xs text-muted-foreground">{t("headerSubtitle")}</p>
            </div>
          </div>
          {/* Tab switcher */}
          <div className="flex gap-1 p-1 bg-muted rounded-lg">
            <button onClick={() => setTab("chat")}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md transition-colors ${tab === "chat" ? "bg-card text-foreground shadow-sm font-medium" : "text-muted-foreground hover:text-foreground"}`}>
              <MessageSquare className="w-3.5 h-3.5" /> {t("tabChat")}
            </button>
            <button onClick={() => setTab("settings")}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md transition-colors ${tab === "settings" ? "bg-card text-foreground shadow-sm font-medium" : "text-muted-foreground hover:text-foreground"}`}>
              <Settings2 className="w-3.5 h-3.5" /> {t("tabSettings")}
            </button>
          </div>
        </div>
      </div>

      {/* Settings tab */}
      {tab === "settings" && (
        <div className="flex-1 overflow-y-auto">
          <AISettingsTab />
        </div>
      )}

      {/* Chat tab */}
      {tab === "chat" && (
        <>
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">

            {isEmpty && (
              <div className="flex flex-col items-center justify-center h-full gap-6 text-center pb-8">
                <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                  <Sparkles className="w-8 h-8 text-primary" />
                </div>
                <div>
                  <p className="text-base font-medium text-foreground">{t("whatWouldYouLike")}</p>
                  <p className="text-sm text-muted-foreground mt-1">{t("queriesRunAgainst")}</p>
                </div>
                <div className="flex flex-wrap gap-2 justify-center max-w-2xl">
                  {CHIP_QUERIES.map((query, i) => (
                    <button key={query} onClick={() => void send(query)}
                      className="px-3 py-1.5 text-xs rounded-full bg-muted hover:bg-muted/80 text-foreground border border-border transition-colors">
                      {t(`chip${i}` as Parameters<typeof t>[0])}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map(msg => (
              <div key={msg.id} className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                {msg.role === "assistant" && (
                  <div className="w-7 h-7 shrink-0 rounded-lg bg-primary/10 flex items-center justify-center mt-0.5">
                    <Bot className="w-3.5 h-3.5 text-primary" />
                  </div>
                )}

                <div className={msg.role === "user" ? "max-w-[60%]" : "w-full max-w-[82%]"}>
                  {msg.role === "user" && (
                    <div className="bg-primary text-primary-foreground rounded-2xl rounded-tr-sm px-4 py-2.5 text-sm">{msg.text}</div>
                  )}

                  {msg.role === "assistant" && msg.loading && (
                    <div className="bg-card border border-border rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="w-4 h-4 animate-spin" /> {t("queryingDb")}
                    </div>
                  )}

                  {msg.role === "assistant" && msg.error && (
                    <div className="bg-destructive/10 border border-destructive/20 rounded-2xl rounded-tl-sm px-4 py-3 text-sm text-destructive">{msg.error}</div>
                  )}

                  {msg.role === "assistant" && msg.response && (
                    <div className="bg-card border border-border rounded-2xl rounded-tl-sm px-4 py-3 space-y-2">

                      {/* Rate limit banner */}
                      {msg.response.isRateLimited && (
                        <div className="flex items-center gap-2 p-2 rounded-lg bg-amber-400/10 border border-amber-400/20 text-xs text-amber-400">
                          <Zap className="w-3.5 h-3.5 shrink-0" />
                          <span>{msg.response.insight}</span>
                        </div>
                      )}

                      {!msg.response.isRateLimited && (
                        <>
                          {/* Type + confidence badge */}
                          <div className="flex items-center gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5">
                              <TypeIcon type={msg.response.type} />
                              <span className="text-xs text-muted-foreground capitalize">{t("typeResponse", { type: msg.response.type })}</span>
                            </div>
                            {msg.response.confidence !== undefined && (
                              <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${
                                msg.response.confidence >= 0.8 ? "bg-green-500/10 text-green-400" :
                                msg.response.confidence >= 0.5 ? "bg-amber-500/10 text-amber-400" :
                                "bg-red-500/10 text-red-400"
                              }`}>
                                {msg.response.confidence >= 0.8 ? t("highConfidence") :
                                 msg.response.confidence >= 0.5 ? t("partialAnswer") : t("lowConfidence")}
                              </span>
                            )}
                          </div>

                          {/* Insight */}
                          <p className="text-sm text-foreground leading-relaxed">{msg.response.insight}</p>

                          {/* Caveats — shown when confidence < 0.8 */}
                          {msg.response.caveats && (
                            <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-500/5 border border-amber-500/15 text-xs text-amber-400/90">
                              <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                              <span>{msg.response.caveats}</span>
                            </div>
                          )}

                          {msg.response.type === "chart" && msg.response.chartConfig && msg.response.data.length > 0 && (
                            <ChartRenderer data={msg.response.data} config={msg.response.chartConfig} />
                          )}
                          {msg.response.type === "table" && msg.response.data.length > 0 && (
                            <TableRenderer data={msg.response.data} />
                          )}

                          {/* Suggested follow-up questions */}
                          {msg.response.suggested_followups && msg.response.suggested_followups.length > 0 && (
                            <div className="pt-1">
                              <p className="text-xs text-muted-foreground/60 mb-1.5">{t("suggestedFollowups")}</p>
                              <div className="flex flex-wrap gap-1.5">
                                {msg.response.suggested_followups.map((q, i) => (
                                  <button key={i} onClick={() => void send(q)} disabled={sending}
                                    className="px-2.5 py-1 text-xs rounded-full bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 transition-colors disabled:opacity-50">
                                    {q}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {msg.response.sqlUsed && (
                            <div>
                              <button onClick={() => toggleSQL(msg.id)}
                                className="flex items-center gap-1 text-xs text-muted-foreground/60 hover:text-muted-foreground transition-colors mt-1">
                                <Code2 className="w-3 h-3" />
                                {msg.showSQL ? t("hideSQL") : t("showSQL")}
                                {msg.showSQL ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                              </button>
                              {msg.showSQL && (
                                <pre className="mt-2 p-3 rounded-lg bg-muted text-xs text-muted-foreground overflow-x-auto whitespace-pre-wrap font-mono">
                                  {msg.response.sqlUsed}
                                </pre>
                              )}
                            </div>
                          )}

                          <div className="flex items-center gap-2 pt-1 border-t border-border/50">
                            <span className="text-xs text-muted-foreground/60">{t("helpful")}</span>
                            <button onClick={() => void submitFeedback(msg.id, true, msg.response?.logId)}
                              className={`p-1 rounded transition-colors ${msg.feedback === "up" ? "text-green-400 bg-green-400/10" : "text-muted-foreground/40 hover:text-green-400"}`}
                              title={t("feedbackUp")}>
                              <ThumbsUp className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => void submitFeedback(msg.id, false, msg.response?.logId)}
                              className={`p-1 rounded transition-colors ${msg.feedback === "down" ? "text-red-400 bg-red-400/10" : "text-muted-foreground/40 hover:text-red-400"}`}>
                              <ThumbsDown className="w-3.5 h-3.5" />
                            </button>
                            {msg.feedback === "up" && (
                              <span className="text-xs text-green-400/70">{t("feedbackThanks")}</span>
                            )}
                          </div>
                        </>
                      )}

                      {/* Upgrade nudge on rate limit */}
                      {msg.response.isRateLimited && (
                        <button onClick={() => setTab("settings")}
                          className="w-full py-2 rounded-lg bg-primary/10 border border-primary/20 text-xs text-primary font-medium hover:bg-primary/20 transition-colors">
                          {t("goToSettings")}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {msg.role === "user" && (
                  <div className="w-7 h-7 shrink-0 rounded-lg bg-muted flex items-center justify-center mt-0.5 text-xs font-bold text-foreground">U</div>
                )}
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          {/* Chips when chat has messages */}
          {!isEmpty && (
            <div className="shrink-0 px-4 pb-2 flex gap-2 overflow-x-auto scrollbar-none">
              {CHIP_QUERIES.slice(0, 5).map((query, i) => (
                <button key={query} onClick={() => void send(query)} disabled={sending}
                  className="shrink-0 px-3 py-1 text-xs rounded-full bg-muted hover:bg-muted/70 text-muted-foreground border border-border transition-colors disabled:opacity-50">
                  {t(`chip${i}` as Parameters<typeof t>[0])}
                </button>
              ))}
              <button onClick={() => setMessages([])}
                className="shrink-0 px-3 py-1 text-xs rounded-full bg-muted hover:bg-muted/70 text-muted-foreground border border-border transition-colors flex items-center gap-1">
                <RefreshCw className="w-3 h-3" /> {t("newChat")}
              </button>
            </div>
          )}

          {/* Input bar */}
          <div className="shrink-0 px-4 pb-4 pt-2 border-t border-border">
            <div className="flex items-center gap-2 bg-card border border-border rounded-xl px-4 py-2.5 focus-within:border-primary transition-colors">
              <input ref={inputRef} value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKey}
                placeholder={t("inputPlaceholder")}
                disabled={sending}
                className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none disabled:opacity-50" />
              <button onClick={() => void send(input)} disabled={!input.trim() || sending}
                className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center disabled:opacity-40 hover:bg-primary/90 transition-colors shrink-0">
                {sending ? <Loader2 className="w-4 h-4 text-primary-foreground animate-spin" /> : <Send className="w-4 h-4 text-primary-foreground" />}
              </button>
            </div>
            <p className="text-xs text-muted-foreground text-center mt-2">
              {t("footerText")}<button onClick={() => setTab("settings")} className="text-primary hover:underline">{t("manageApiKey")}</button>
            </p>
          </div>
        </>
      )}
    </div>
  );
}
