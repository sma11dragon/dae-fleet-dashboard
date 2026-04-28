"use client";

import { useState, useEffect } from "react";
import {
  TrendingUp, Trophy, ChevronDown, ChevronUp, Info,
  Fuel, ShieldCheck, Clock, BadgePercent, RefreshCw,
} from "lucide-react";
import {
  LineChart, Line, BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, ReferenceLine,
} from "recharts";
import { InfoTooltip } from "@/components/shared/InfoTooltip";
import { useTranslations } from "next-intl";

// ─── Types ────────────────────────────────────────────────────────────────────

interface TrendPoint {
  date:                string;
  score:               number;
  fuelEfficiencyScore: number;
  complianceScore:     number;
  idleTimeScore:       number;
  subsidyCaptureScore: number;
}

interface PeerFleet {
  label:               string;
  isOwn:               boolean;
  score:               number;
  fuelEfficiencyScore: number;
  complianceScore:     number;
  idleTimeScore:       number;
  subsidyCaptureScore: number;
}

interface BenchmarkData {
  overallScore:         number;
  fuelEfficiencyScore:  number;
  complianceScore:      number;
  subsidyCaptureScore:  number;
  idleTimeScore:        number;
  industryAvgScore:     number;
  peerPercentile:       number;
  snapshotDate:         string | null;
  coachingTip:          string;
  weakestDimension:     string;
  trend:                TrendPoint[];
  peers:                PeerFleet[];
  ownRank:              number;
  totalPeers:           number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function scoreColor(s: number) {
  return s >= 75 ? "#10B981" : s >= 50 ? "#F59E0B" : "#EF4444";
}

function scoreLabelKey(s: number): "scoreLabelGood" | "scoreLabelAverage" | "scoreLabelNeedsWork" {
  return s >= 75 ? "scoreLabelGood" : s >= 50 ? "scoreLabelAverage" : "scoreLabelNeedsWork";
}

function fmtMonth(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("en-MY", { month: "short", year: "2-digit" });
}

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

// ─── Score Ring ───────────────────────────────────────────────────────────────

function ScoreRing({
  score, size = 120, strokeWidth = 10, label,
}: {
  score: number; size?: number; strokeWidth?: number; label?: string;
}) {
  const t = useTranslations("benchmarks");
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  const color = scoreColor(score);

  return (
    <div className="flex flex-col items-center gap-2">
      <svg width={size} height={size}>
        <circle
          cx={size / 2} cy={size / 2} r={r}
          fill="none" stroke="hsl(var(--border))" strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2} cy={size / 2} r={r}
          fill="none" stroke={color} strokeWidth={strokeWidth}
          strokeDasharray={`${dash} ${circ - dash}`}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: "stroke-dasharray 0.8s ease" }}
        />
        <text
          x={size / 2} y={size / 2 - 6}
          textAnchor="middle" fontSize={size * 0.22} fontWeight="800"
          fill="currentColor"
        >
          {score}
        </text>
        <text
          x={size / 2} y={size / 2 + 14}
          textAnchor="middle" fontSize={size * 0.1} fill={color}
          fontWeight="600"
        >
          {t(scoreLabelKey(score))}
        </text>
      </svg>
      {label && <span className="text-xs text-muted-foreground">{label}</span>}
    </div>
  );
}

// ─── Dimension Bar ────────────────────────────────────────────────────────────

function DimensionBar({
  icon, label, score, industryAvg, tooltip,
}: {
  icon: React.ReactNode;
  label: string;
  score: number;
  industryAvg: number;
  tooltip: string;
}) {
  const t = useTranslations("benchmarks");
  const color = scoreColor(score);
  const delta = score - industryAvg;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
          {icon}
          {label}
          <InfoTooltip text={tooltip} />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold" style={{ color }}>{score}</span>
          <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${
            delta >= 0
              ? "text-emerald-400 bg-emerald-400/10"
              : "text-red-400 bg-red-400/10"
          }`}>
            {delta >= 0 ? `+${delta}` : delta} {t("vsAvg")}
          </span>
        </div>
      </div>
      <div className="relative h-3 bg-muted rounded-full overflow-visible">
        {/* industry avg marker */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-muted-foreground/60 z-10"
          style={{ left: `${industryAvg}%` }}
          title={`Industry avg: ${industryAvg}`}
        />
        {/* score bar */}
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${score}%`, background: color }}
        />
      </div>
      <div className="flex justify-between text-[10px] text-muted-foreground">
        <span>0</span>
        <span>{t("industryAvgVal", { val: industryAvg })}</span>
        <span>100</span>
      </div>
    </div>
  );
}

// ─── Peer Row ─────────────────────────────────────────────────────────────────

function PeerRow({
  peer, rank, industryAvg,
}: {
  peer: PeerFleet; rank: number; industryAvg: number;
}) {
  const color = scoreColor(peer.score);
  const delta = peer.score - industryAvg;

  return (
    <tr className={`border-b border-border/50 transition-colors ${
      peer.isOwn ? "bg-primary/5" : "hover:bg-muted/30"
    }`}>
      <td className="px-4 py-3 text-sm text-muted-foreground w-8">{rank}</td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          {peer.isOwn && (
            <span className="text-[10px] font-semibold text-primary bg-primary/10 border border-primary/20 px-1.5 py-0.5 rounded">
              YOU
            </span>
          )}
          <span className={`text-sm font-medium ${peer.isOwn ? "text-foreground" : "text-muted-foreground"}`}>
            {peer.label}
          </span>
        </div>
      </td>
      <td className="px-4 py-3 text-center">
        <span className="text-sm font-bold" style={{ color }}>{peer.score}</span>
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden max-w-[120px]">
            <div
              className="h-full rounded-full"
              style={{ width: `${peer.score}%`, background: color }}
            />
          </div>
          <span className={`text-xs ${delta >= 0 ? "text-emerald-400" : "text-red-400"}`}>
            {delta >= 0 ? `+${delta}` : delta}
          </span>
        </div>
      </td>
      <td className="px-4 py-3 text-center text-xs text-muted-foreground">{peer.fuelEfficiencyScore}</td>
      <td className="px-4 py-3 text-center text-xs text-muted-foreground">{peer.complianceScore}</td>
      <td className="px-4 py-3 text-center text-xs text-muted-foreground">{peer.idleTimeScore}</td>
      <td className="px-4 py-3 text-center text-xs text-muted-foreground">{peer.subsidyCaptureScore}</td>
    </tr>
  );
}

// ─── Explainer ────────────────────────────────────────────────────────────────

function ScoreExplainer() {
  const t = useTranslations("benchmarks");
  const [open, setOpen] = useState(false);

  const dims = [
    { dimKey: "dimFuelEffPct", descKey: "dimFuelEffDesc" },
    { dimKey: "dimCompliancePct", descKey: "dimComplianceDesc" },
    { dimKey: "dimIdleTimePct", descKey: "dimIdleTimeDesc" },
    { dimKey: "dimSubsidyCapturePct", descKey: "dimSubsidyCaptureDesc" },
  ] as const;

  return (
    <div className="border border-border/50 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Info className="w-4 h-4" />
          {t("explainerTitle")}
        </div>
        {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
      </button>
      {open && (
        <div className="px-4 pb-4 pt-1 space-y-3 text-sm text-muted-foreground border-t border-border/50">
          <p>{t("explainerIntro")}</p>
          <div className="grid grid-cols-2 gap-3">
            {dims.map(({ dimKey, descKey }) => (
              <div key={dimKey} className="bg-muted/30 rounded p-3">
                <p className="font-semibold text-foreground text-xs mb-1">{t(dimKey)}</p>
                <p className="text-xs">{t(descKey)}</p>
              </div>
            ))}
          </div>
          <p className="text-xs">{t("explainerFooter")}</p>
        </div>
      )}
    </div>
  );
}

// ─── Custom Tooltip ───────────────────────────────────────────────────────────

function TrendTooltip({ active, payload, label }: {
  active?: boolean;
  payload?: { name: string; value: number; color: string }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-lg shadow-xl p-3 text-sm min-w-[160px]">
      <p className="font-semibold text-foreground mb-2">{label}</p>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span className="w-2 h-2 rounded-full inline-block" style={{ background: p.color }} />
            {p.name}
          </span>
          <span className="font-bold text-foreground">{p.value}</span>
        </div>
      ))}
    </div>
  );
}

function PeerTooltip({ active, payload, label }: {
  active?: boolean;
  payload?: { name: string; value: number; fill: string }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-lg shadow-xl p-3 text-sm min-w-[140px]">
      <p className="font-semibold text-foreground mb-2">{label}</p>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">{p.name}</span>
          <span className="font-bold text-foreground">{p.value}</span>
        </div>
      ))}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function BenchmarksPage() {
  const t = useTranslations("benchmarks");
  const [data, setData]       = useState<BenchmarkData | null>(null);
  const [loading, setLoading] = useState(true);
  const [trendView, setTrendView] = useState<"overall" | "dimensions">("overall");

  useEffect(() => {
    fetch("/api/fleet/benchmarks")
      .then((r) => r.json())
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-muted-foreground text-sm">
        {t("failedToLoad")}
      </div>
    );
  }

  const trendData = data.trend.map((t) => ({
    ...t,
    month: fmtMonth(t.date),
  }));

  // For peer bar chart — show all peers sorted by score
  const peerChartData = [...data.peers].sort((a, b) => b.score - a.score);

  return (
    <div className="space-y-6 p-6">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <TrendingUp className="w-6 h-6 text-primary" />
            {t("pageTitle")}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {t("pageSubtitle")}
            {data.snapshotDate && (
              <span className="ml-2 text-xs">
                {t("lastUpdated", { date: new Date(data.snapshotDate).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" }) })}
              </span>
            )}
          </p>
        </div>
        <InfoTooltip text={t("pageTooltip")} />
      </div>

      {/* Hero row: big ring + rank + peer summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

        {/* Overall score ring */}
        <div className="bg-card border border-border rounded-xl p-6 flex flex-col items-center justify-center gap-3">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t("fleetScore")}</p>
          <ScoreRing score={data.overallScore} size={140} strokeWidth={12} />
          <div className="flex items-center gap-1.5 text-sm">
            <span className="text-muted-foreground">{t("industryAvgLabel")}</span>
            <span className="font-semibold text-foreground">{data.industryAvgScore}</span>
            <span className={`ml-1 font-semibold ${data.overallScore >= data.industryAvgScore ? "text-emerald-400" : "text-amber-400"}`}>
              {data.overallScore >= data.industryAvgScore
                ? t("abovePts", { pts: data.overallScore - data.industryAvgScore })
                : t("belowPts", { pts: data.industryAvgScore - data.overallScore })}
            </span>
          </div>
        </div>

        {/* Rank card */}
        <div className="bg-card border border-border rounded-xl p-6 flex flex-col items-center justify-center gap-3">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t("peerRank")}</p>
          <div className="flex items-center gap-3">
            <Trophy className={`w-10 h-10 ${data.ownRank === 1 ? "text-amber-400" : data.ownRank <= 3 ? "text-zinc-400" : "text-muted-foreground"}`} />
            <div className="text-center">
              <p className="text-5xl font-black text-foreground leading-none">{ordinal(data.ownRank)}</p>
              <p className="text-sm text-muted-foreground mt-1">{t("ofFleets", { total: data.totalPeers })}</p>
            </div>
          </div>
          <div className="w-full bg-muted rounded-full h-2.5 overflow-hidden">
            <div
              className="h-full rounded-full bg-primary transition-all duration-700"
              style={{ width: `${data.peerPercentile}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {t("topPercentile", { pct: 100 - data.peerPercentile })}
          </p>
        </div>

        {/* Quick dimension scores */}
        <div className="bg-card border border-border rounded-xl p-6 space-y-4">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t("scoreBreakdown")}</p>
          {[
            { labelKey: "dimFuelEff",       score: data.fuelEfficiencyScore },
            { labelKey: "dimCompliance",    score: data.complianceScore },
            { labelKey: "dimIdleTime",      score: data.idleTimeScore },
            { labelKey: "dimSubsidyCapture", score: data.subsidyCaptureScore },
          ].map(({ labelKey, score }) => (
            <div key={labelKey} className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground w-28 shrink-0">{t(labelKey as Parameters<typeof t>[0])}</span>
              <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{ width: `${score}%`, background: scoreColor(score) }}
                />
              </div>
              <span className="text-xs font-bold w-6 text-right" style={{ color: scoreColor(score) }}>{score}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Dimension detail bars */}
      <div className="bg-card border border-border rounded-xl p-6 space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">
            {t("dimensionAnalysis")}
            <InfoTooltip text={t("dimensionAnalysisTooltip")} />
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <DimensionBar
            icon={<Fuel className="w-4 h-4 text-[var(--dae-blue-400)]" />}
            label={t("dimFuelEff")}
            score={data.fuelEfficiencyScore}
            industryAvg={data.industryAvgScore}
            tooltip={t("dimFuelEffTooltip")}
          />
          <DimensionBar
            icon={<ShieldCheck className="w-4 h-4 text-emerald-400" />}
            label={t("dimCompliance")}
            score={data.complianceScore}
            industryAvg={data.industryAvgScore}
            tooltip={t("dimComplianceTooltip")}
          />
          <DimensionBar
            icon={<Clock className="w-4 h-4 text-amber-400" />}
            label={t("dimIdleTime")}
            score={data.idleTimeScore}
            industryAvg={data.industryAvgScore}
            tooltip={t("dimIdleTimeTooltip")}
          />
          <DimensionBar
            icon={<BadgePercent className="w-4 h-4 text-purple-400" />}
            label={t("dimSubsidyCapture")}
            score={data.subsidyCaptureScore}
            industryAvg={data.industryAvgScore}
            tooltip={t("dimSubsidyTooltip")}
          />
        </div>
      </div>

      {/* Peer comparison chart + table */}
      <div className="bg-card border border-border rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">
            {t("peerGroupComparison")}
            <InfoTooltip text={t("peerGroupTooltip")} />
          </h2>
        </div>

        {/* Bar chart */}
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={peerChartData} margin={{ top: 8, right: 16, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: "#9CA3AF", fontSize: 11 }} />
              <YAxis domain={[0, 100]} tick={{ fill: "#9CA3AF", fontSize: 11 }} />
              <Tooltip content={<PeerTooltip />} />
              <ReferenceLine y={data.industryAvgScore} stroke="#9CA3AF" strokeDasharray="4 4" label={{ value: `Avg ${data.industryAvgScore}`, fill: "#9CA3AF", fontSize: 10, position: "right" }} />
              <Bar
                dataKey="score"
                name={t("lineFleetScore")}
                radius={[4, 4, 0, 0]}
                fill="#6B7280"
              >
                {peerChartData.map((entry, idx) => (
                  <Cell key={idx} fill={entry.isOwn ? "#3B82F6" : "#6B7280"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/50">
                <th className="px-4 py-2 text-left text-xs text-muted-foreground font-medium w-8">{t("colRank")}</th>
                <th className="px-4 py-2 text-left text-xs text-muted-foreground font-medium">{t("colFleet")}</th>
                <th className="px-4 py-2 text-center text-xs text-muted-foreground font-medium">{t("colScore")}</th>
                <th className="px-4 py-2 text-left text-xs text-muted-foreground font-medium">{t("colVsAvg")}</th>
                <th className="px-4 py-2 text-center text-xs text-muted-foreground font-medium">{t("colFuelEff")}</th>
                <th className="px-4 py-2 text-center text-xs text-muted-foreground font-medium">{t("colCompliance")}</th>
                <th className="px-4 py-2 text-center text-xs text-muted-foreground font-medium">{t("colIdle")}</th>
                <th className="px-4 py-2 text-center text-xs text-muted-foreground font-medium">{t("colSubsidy")}</th>
              </tr>
            </thead>
            <tbody>
              {data.peers.map((peer, idx) => (
                <PeerRow
                  key={peer.label}
                  peer={peer}
                  rank={idx + 1}
                  industryAvg={data.industryAvgScore}
                />
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 12-month trend */}
      <div className="bg-card border border-border rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">
            {t("scoreTrend12")}
            <InfoTooltip text={t("scoreTrendTooltip")} />
          </h2>
          <div className="flex items-center gap-1 bg-muted rounded-lg p-0.5 text-xs">
            <button
              onClick={() => setTrendView("overall")}
              className={`px-3 py-1 rounded-md transition-colors ${trendView === "overall" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            >
              {t("viewOverall")}
            </button>
            <button
              onClick={() => setTrendView("dimensions")}
              className={`px-3 py-1 rounded-md transition-colors ${trendView === "dimensions" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            >
              {t("viewDimensions")}
            </button>
          </div>
        </div>

        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trendData} margin={{ top: 8, right: 16, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="month" tick={{ fill: "#9CA3AF", fontSize: 11 }} />
              <YAxis domain={[0, 100]} tick={{ fill: "#9CA3AF", fontSize: 11 }} />
              <Tooltip content={<TrendTooltip />} />
              <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
              <ReferenceLine y={data.industryAvgScore} stroke="#9CA3AF" strokeDasharray="4 4" />
              {trendView === "overall" ? (
                <Line
                  type="monotone" dataKey="score" name={t("lineFleetScore")}
                  stroke="#3B82F6" strokeWidth={2.5} dot={{ r: 3, fill: "#3B82F6" }}
                  activeDot={{ r: 5 }}
                />
              ) : (
                <>
                  <Line type="monotone" dataKey="fuelEfficiencyScore" name={t("lineFuelEff")}    stroke="#3B82F6" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="complianceScore"     name={t("lineCompliance")} stroke="#10B981" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="idleTimeScore"       name={t("lineIdleTime")}   stroke="#F59E0B" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="subsidyCaptureScore" name={t("lineSubsidy")}    stroke="#A855F7" strokeWidth={2} dot={false} />
                </>
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* AI coaching tip */}
      <div className="bg-card border border-primary/20 rounded-xl p-5 flex gap-4">
        <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
          <TrendingUp className="w-4 h-4 text-primary" />
        </div>
        <div className="space-y-1 flex-1">
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold text-foreground">{t("aiCoachingTip")}</p>
            <span className="text-[10px] font-medium text-primary bg-primary/10 border border-primary/20 px-1.5 py-0.5 rounded">
              {t("focusDimension", { dim: data.weakestDimension })}
            </span>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">{data.coachingTip}</p>
        </div>
      </div>

      {/* Score explainer */}
      <ScoreExplainer />

    </div>
  );
}
