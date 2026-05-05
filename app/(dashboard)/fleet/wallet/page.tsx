"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Wallet, AlertTriangle, Plus, ChevronLeft, ChevronRight,
  CheckCircle2, XCircle, ArrowUpRight, ArrowDownLeft, RefreshCw, ShieldCheck,
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { useTranslations } from "next-intl";
import { InfoTooltip } from "@/components/shared/InfoTooltip";

// ─── Types ────────────────────────────────────────────────────────────────────

interface WalletAccount {
  id: string;
  balance_myr: string;
  credit_limit_myr: string;
  low_balance_alert: string;
  last_topup_at: string | null;
}

interface SpendPoint {
  day: string;    // "2026-03-24"
  amount: string; // "2500.00"
}

type LedgerType = "topup" | "debit" | "refund" | "adjustment";

interface LedgerEntry {
  id: string;
  type: LedgerType;
  amount_myr: string;
  balance_after_myr: string;
  reference: string | null;
  note: string | null;
  created_at: string;
}

interface AuthResult {
  authorized: boolean;
  balance: number;
  available: number;
  required: number;
  shortfall?: number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtMYR(val: string | number) {
  return parseFloat(String(val)).toLocaleString("en-MY", {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString("en-MY", {
    day: "numeric", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function fmtDayLabel(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("en-MY", { day: "numeric", month: "short" });
}

const TYPE_LABEL_KEYS: Record<LedgerType, string> = {
  topup: "typeTopup",
  debit: "typeDebit",
  refund: "typeRefund",
  adjustment: "typeAdjustment",
};

const TYPE_COLORS: Record<LedgerType, string> = {
  topup: "text-emerald-400 bg-emerald-400/10",
  debit: "text-red-400 bg-red-400/10",
  refund: "text-[var(--dae-blue-400)] bg-[rgba(76,132,255,0.10)]",
  adjustment: "text-amber-400 bg-amber-400/10",
};

const TYPE_SIGN: Record<LedgerType, string> = {
  topup: "+", debit: "−", refund: "+", adjustment: "±",
};

function TypeBadge({ type }: { type: LedgerType }) {
  const t = useTranslations("wallet");
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium ${TYPE_COLORS[type]}`}>
      {type === "topup" || type === "refund"
        ? <ArrowUpRight className="w-3 h-3" />
        : <ArrowDownLeft className="w-3 h-3" />}
      {t(TYPE_LABEL_KEYS[type] as Parameters<typeof t>[0])}
    </span>
  );
}

const PAGE_SIZE = 20;

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function WalletPage() {
  const t = useTranslations("wallet");
  const tCommon = useTranslations("common");
  // Wallet summary
  const [wallet,    setWallet]    = useState<WalletAccount | null>(null);
  const [spendData, setSpendData] = useState<{ day: string; label: string; amount: number }[]>([]);
  const [walletLoading, setWalletLoading] = useState(true);

  // Ledger
  const [ledger,        setLedger]        = useState<LedgerEntry[]>([]);
  const [total,         setTotal]         = useState(0);
  const [ledgerLoading, setLedgerLoading] = useState(true);
  const [page,          setPage]          = useState(0);
  const [typeFilter,    setTypeFilter]    = useState("");
  const [startDate,     setStartDate]     = useState("");
  const [endDate,       setEndDate]       = useState("");

  // Top-up dialog
  const [showTopUp,      setShowTopUp]      = useState(false);
  const [topUpAmount,    setTopUpAmount]    = useState("");
  const [topUpRef,       setTopUpRef]       = useState("");
  const [topUpNote,      setTopUpNote]      = useState("");
  const [topUpLoading,   setTopUpLoading]   = useState(false);
  const [topUpError,     setTopUpError]     = useState("");
  const [topUpSuccess,   setTopUpSuccess]   = useState(false);

  // Auth check
  const [authAmount,   setAuthAmount]   = useState("");
  const [authResult,   setAuthResult]   = useState<AuthResult | null>(null);
  const [authChecking, setAuthChecking] = useState(false);

  // ── Loaders ──────────────────────────────────────────────────────────────

  const loadWallet = useCallback(async () => {
    setWalletLoading(true);
    const res = await fetch("/api/fleet/wallet");
    if (res.ok) {
      const d = await res.json() as { wallet: WalletAccount; spendByDay: SpendPoint[] };
      setWallet(d.wallet);
      setSpendData(
        (d.spendByDay ?? []).map((p) => ({
          day: p.day,
          label: fmtDayLabel(p.day),
          amount: parseFloat(p.amount),
        }))
      );
    }
    setWalletLoading(false);
  }, []);

  const loadLedger = useCallback(async (pg: number, type: string, sd: string, ed: string) => {
    setLedgerLoading(true);
    const p = new URLSearchParams();
    if (type) p.set("type", type);
    if (sd)   p.set("startDate", sd);
    if (ed)   p.set("endDate",   ed);
    p.set("limit",  String(PAGE_SIZE));
    p.set("offset", String(pg * PAGE_SIZE));
    const res = await fetch(`/api/fleet/wallet/ledger?${p}`);
    if (res.ok) {
      const d = await res.json() as { ledger: LedgerEntry[]; total: number };
      setLedger(d.ledger);
      setTotal(d.total);
    }
    setLedgerLoading(false);
  }, []);

  useEffect(() => { loadWallet(); }, [loadWallet]);

  useEffect(() => {
    setPage(0);
    loadLedger(0, typeFilter, startDate, endDate);
  }, [typeFilter, startDate, endDate, loadLedger]);

  // ── Top-up ───────────────────────────────────────────────────────────────

  async function handleTopUp() {
    const amount = parseFloat(topUpAmount);
    if (isNaN(amount) || amount <= 0) { setTopUpError(t("invalidAmount")); return; }
    setTopUpLoading(true);
    setTopUpError("");
    try {
      const res = await fetch("/api/fleet/wallet/topup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount_myr: amount, reference: topUpRef || null, note: topUpNote || null }),
      });
      const d = await res.json();
      if (!res.ok) {
        setTopUpError(d.error ?? t("topUpFailed"));
      } else {
        setTopUpSuccess(true);
        setTopUpAmount(""); setTopUpRef(""); setTopUpNote("");
        await loadWallet();
        await loadLedger(0, typeFilter, startDate, endDate);
        setPage(0);
        setTimeout(() => { setShowTopUp(false); setTopUpSuccess(false); }, 1800);
      }
    } finally {
      setTopUpLoading(false);
    }
  }

  function openTopUp() {
    setTopUpAmount(""); setTopUpRef(""); setTopUpNote("");
    setTopUpError(""); setTopUpSuccess(false);
    setShowTopUp(true);
  }

  // ── Auth check ───────────────────────────────────────────────────────────

  async function handleAuthCheck() {
    const amount = parseFloat(authAmount);
    if (isNaN(amount) || amount <= 0) return;
    setAuthChecking(true);
    setAuthResult(null);
    const res = await fetch(`/api/fleet/wallet/authorize?amount=${amount}`);
    if (res.ok) setAuthResult(await res.json());
    setAuthChecking(false);
  }

  // ── Derived ──────────────────────────────────────────────────────────────

  const balance     = wallet ? parseFloat(wallet.balance_myr)     : 0;
  const creditLimit = wallet ? parseFloat(wallet.credit_limit_myr) : 0;
  const alertThresh = wallet ? parseFloat(wallet.low_balance_alert) : 0;
  const available   = balance + creditLimit;
  const isLow       = wallet !== null && balance < alertThresh;
  const totalPages  = Math.ceil(total / PAGE_SIZE);

  // ── Ledger columns ───────────────────────────────────────────────────────

  const columns: Column<LedgerEntry>[] = [
    {
      key: "created_at", header: t("colDate"),
      render: (r) => <span className="font-mono text-xs whitespace-nowrap">{fmtDate(r.created_at)}</span>,
    },
    {
      key: "type", header: t("colType"),
      render: (r) => <TypeBadge type={r.type} />,
    },
    {
      key: "note", header: t("colDescription"),
      render: (r) => (
        <div>
          <p className="text-sm text-foreground">{r.note ?? "—"}</p>
          {r.reference && <p className="text-xs text-muted-foreground font-mono mt-0.5">{r.reference}</p>}
        </div>
      ),
    },
    {
      key: "amount_myr", header: t("colAmount"),
      render: (r) => (
        <span className={`font-mono font-semibold ${r.type === "topup" || r.type === "refund" ? "text-emerald-400" : r.type === "debit" ? "text-red-400" : "text-foreground"}`}>
          {TYPE_SIGN[r.type]} {fmtMYR(r.amount_myr)}
        </span>
      ),
    },
    {
      key: "balance_after_myr", header: t("colBalance"),
      render: (r) => (
        <span className="font-mono text-sm text-muted-foreground">
          {tCommon("currencyCode")} {fmtMYR(r.balance_after_myr)}
        </span>
      ),
    },
  ];

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{t("title")}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {t("pageSubtitle")}
          </p>
        </div>
        <button
          onClick={openTopUp}
          className="flex items-center gap-2 bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 rounded-lg font-medium text-sm transition-colors"
        >
          <Plus className="w-4 h-4" /> {t("topUpButton")}
        </button>
      </div>

      {/* ── Low balance alert ── */}
      {isLow && (
        <div className="flex items-start gap-3 p-4 rounded-xl border border-amber-500/30 bg-amber-500/10">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-amber-300">{t("lowBalanceTitle")}</p>
            <p className="text-sm text-amber-400/80 mt-0.5">
              {t("lowBalanceBody", { balance: fmtMYR(balance), threshold: fmtMYR(alertThresh) })}
            </p>
          </div>
        </div>
      )}

      {/* ── KPI row ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Balance */}
        <div className="fleet-card">
          <div className="flex items-center gap-2 mb-2">
            <Wallet className="w-4 h-4 text-primary" />
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{t("balanceLabel")}</p>
            <InfoTooltip text={t("balanceTooltip")} />
          </div>
          <p className="text-2xl font-bold font-mono text-foreground">
            {walletLoading ? "—" : `${tCommon("currencyCode")} ${fmtMYR(balance)}`}
          </p>
          {wallet?.last_topup_at && (
            <p className="text-xs text-muted-foreground mt-1.5">
              {t("lastTopUpLabel", { date: fmtDate(wallet.last_topup_at!) })}
            </p>
          )}
        </div>

        {/* Credit limit */}
        <div className="fleet-card">
          <div className="flex items-center gap-1 mb-2">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{t("creditLimit")}</p>
            <InfoTooltip text={t("creditLimitTooltip")} />
          </div>
          <p className="text-2xl font-bold font-mono text-foreground">
            {walletLoading ? "—" : `${tCommon("currencyCode")} ${fmtMYR(creditLimit)}`}
          </p>
          <p className="text-xs text-muted-foreground mt-1.5">{t("approvedCredit")}</p>
        </div>

        {/* Available */}
        <div className="fleet-card">
          <div className="flex items-center gap-1 mb-2">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{t("totalAvailable")}</p>
            <InfoTooltip text={t("totalAvailableTooltip")} />
          </div>
          <p className="text-2xl font-bold font-mono text-emerald-400">
            {walletLoading ? "—" : `${tCommon("currencyCode")} ${fmtMYR(available)}`}
          </p>
          <p className="text-xs text-muted-foreground mt-1.5">{t("balancePlusCreditLine")}</p>
        </div>

        {/* Alert threshold */}
        <div className="fleet-card">
          <div className="flex items-center gap-1 mb-2">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{t("alertThreshold")}</p>
            <InfoTooltip text={t("alertThresholdTooltip")} />
          </div>
          <p className={`text-2xl font-bold font-mono ${isLow ? "text-amber-400" : "text-foreground"}`}>
            {walletLoading ? "—" : `${tCommon("currencyCode")} ${fmtMYR(alertThresh)}`}
          </p>
          <p className={`text-xs mt-1.5 ${isLow ? "text-amber-400/80" : "text-muted-foreground"}`}>
            {isLow ? t("belowThreshold") : t("lowBalanceReminder")}
          </p>
        </div>
      </div>

      {/* ── Spend chart ── */}
      <div className="fleet-card">
        <div className="mb-4">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold text-foreground">{t("spendChartTitle")}</h2>
            <InfoTooltip text={t("spendChartTooltip")} />
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">{t("spendChartSubtitle")}</p>
        </div>
        {!walletLoading && spendData.length > 0 ? (
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={spendData} margin={{ top: 4, right: 8, bottom: 4, left: 0 }}>
              <defs>
                <linearGradient id="spendGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#3B82F6" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis
                dataKey="label"
                tick={{ fill: "#6B7280", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                tick={{ fill: "#6B7280", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => v === 0 ? "0" : `${(v / 1000).toFixed(1)}k`}
              />
              <Tooltip
                contentStyle={{ backgroundColor: "#1E2A3B", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "8px", fontSize: "12px" }}
                formatter={(v) => [`${tCommon("currencyCode")} ${fmtMYR(Number(v ?? 0))}`, t("spendLegend")]}
                labelStyle={{ color: "#9CA3AF" }}
              />
              <Area
                type="monotone"
                dataKey="amount"
                stroke="#3B82F6"
                strokeWidth={2}
                fill="url(#spendGradient)"
                dot={false}
                activeDot={{ r: 4, fill: "#3B82F6" }}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-[200px] flex items-center justify-center text-muted-foreground text-sm">
            {walletLoading ? tCommon("loading") : t("noSpendData")}
          </div>
        )}
      </div>

      {/* ── Auth check ── */}
      <div className="fleet-card">
        <div className="flex items-center gap-2 mb-4">
          <ShieldCheck className="w-4 h-4 text-primary" />
          <h2 className="font-semibold text-foreground">{t("authCheckTitle")}</h2>
        </div>
        <p className="text-sm text-muted-foreground mb-4">
          {t("authCheckDesc")}
        </p>
        <div className="flex items-end gap-3">
          <div className="flex-1 max-w-xs">
            <label className="text-xs text-muted-foreground mb-1 block">{t("authAmountLabel")}</label>
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder={t("authAmountPlaceholder")}
              value={authAmount}
              onChange={(e) => { setAuthAmount(e.target.value); setAuthResult(null); }}
              onKeyDown={(e) => e.key === "Enter" && handleAuthCheck()}
              className="w-full px-3 py-2 text-sm bg-muted/40 border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
            />
          </div>
          <button
            onClick={handleAuthCheck}
            disabled={authChecking || !authAmount}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-muted/40 border border-border rounded-lg text-foreground hover:bg-muted/60 transition-colors disabled:opacity-40"
          >
            {authChecking ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            {t("check")}
          </button>
        </div>

        {authResult && (
          <div className={`mt-4 p-4 rounded-xl border ${authResult.authorized ? "border-emerald-500/30 bg-emerald-500/10" : "border-red-500/30 bg-red-500/10"}`}>
            <div className="flex items-center gap-2 mb-2">
              {authResult.authorized
                ? <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                : <XCircle     className="w-5 h-5 text-red-400" />}
              <span className={`font-semibold ${authResult.authorized ? "text-emerald-300" : "text-red-300"}`}>
                {authResult.authorized ? t("approvedMsg") : t("declinedMsg")}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-4 mt-2 text-sm">
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">{t("required")}</p>
                <p className="font-mono font-medium text-foreground">{tCommon("currencyCode")} {fmtMYR(authResult.required)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">{t("available")}</p>
                <p className="font-mono font-medium text-foreground">{tCommon("currencyCode")} {fmtMYR(authResult.available)}</p>
              </div>
              {!authResult.authorized && authResult.shortfall != null && (
                <div>
                  <p className="text-xs text-muted-foreground mb-0.5">{t("shortfall")}</p>
                  <p className="font-mono font-medium text-red-400">{tCommon("currencyCode")} {fmtMYR(authResult.shortfall)}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ── Ledger ── */}
      <div className="fleet-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold text-foreground">{t("ledgerSection")}</h2>
            <InfoTooltip text={t("ledgerTooltip")} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="text-sm bg-muted/40 border border-border rounded-lg px-3 py-1.5 text-foreground focus:outline-none focus:border-primary"
            >
              <option value="">{t("allTypes")}</option>
              <option value="topup">{t("typeTopup")}</option>
              <option value="debit">{t("typeDebit")}</option>
              <option value="refund">{t("typeRefund")}</option>
              <option value="adjustment">{t("typeAdjustment")}</option>
            </select>
            <div>
              <label className="sr-only">From</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="text-sm bg-muted/40 border border-border rounded-lg px-3 py-1.5 text-foreground focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="sr-only">To</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="text-sm bg-muted/40 border border-border rounded-lg px-3 py-1.5 text-foreground focus:outline-none focus:border-primary"
              />
            </div>
            {(typeFilter || startDate || endDate) && (
              <button
                onClick={() => { setTypeFilter(""); setStartDate(""); setEndDate(""); }}
                className="text-xs text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
              >
                {tCommon("clearAll")}
              </button>
            )}
          </div>
        </div>

        <DataTable
          columns={columns}
          data={ledger}
          loading={ledgerLoading}
          rowKey={(r) => r.id}
          emptyMessage={t("ledgerNoMatch")}
        />

        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4 pt-4 border-t border-border">
            <p className="text-sm text-muted-foreground">
              {t("showingRange", { from: page * PAGE_SIZE + 1, to: Math.min((page + 1) * PAGE_SIZE, total), total })}
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => { const p = page - 1; setPage(p); loadLedger(p, typeFilter, startDate, endDate); }}
                disabled={page === 0 || ledgerLoading}
                className="p-1.5 rounded hover:bg-accent/40 text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm font-medium text-foreground">{page + 1} / {totalPages}</span>
              <button
                onClick={() => { const p = page + 1; setPage(p); loadLedger(p, typeFilter, startDate, endDate); }}
                disabled={page >= totalPages - 1 || ledgerLoading}
                className="p-1.5 rounded hover:bg-accent/40 text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Top-up dialog ── */}
      <Dialog open={showTopUp} onOpenChange={(open) => { if (!topUpLoading) setShowTopUp(open); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("topUpTitle")}</DialogTitle>
          </DialogHeader>

          {topUpSuccess ? (
            <div className="py-8 text-center">
              <div className="w-14 h-14 rounded-full bg-emerald-500/20 flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-7 h-7 text-emerald-400" />
              </div>
              <p className="font-semibold text-foreground text-lg">{t("topUpSuccess")}</p>
              <p className="text-sm text-muted-foreground mt-1">{t("topUpSuccessBody")}</p>
            </div>
          ) : (
            <>
              <div className="space-y-4 py-1">
                <div>
                  <Label className="text-sm">{t("amountLabel")} <span className="text-red-400">*</span></Label>
                  <Input
                    type="number"
                    min="1"
                    step="0.01"
                    placeholder="e.g. 5000.00"
                    value={topUpAmount}
                    onChange={(e) => setTopUpAmount(e.target.value)}
                    className="mt-1.5"
                  />
                </div>
                <div>
                  <Label className="text-sm">{t("referenceOptional")}</Label>
                  <Input
                    placeholder="e.g. Bank transfer ref, cheque no."
                    value={topUpRef}
                    onChange={(e) => setTopUpRef(e.target.value)}
                    className="mt-1.5"
                  />
                </div>
                <div>
                  <Label className="text-sm">{t("noteOptional")}</Label>
                  <Input
                    placeholder="e.g. Monthly fuel budget top-up"
                    value={topUpNote}
                    onChange={(e) => setTopUpNote(e.target.value)}
                    className="mt-1.5"
                  />
                </div>
                {topUpError && (
                  <p className="text-sm text-red-400 flex items-center gap-1.5">
                    <XCircle className="w-4 h-4 shrink-0" /> {topUpError}
                  </p>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowTopUp(false)} disabled={topUpLoading}>
                  {tCommon("cancel")}
                </Button>
                <Button onClick={handleTopUp} disabled={topUpLoading || !topUpAmount}>
                  {topUpLoading ? t("processing") : t("confirmTopUp")}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
