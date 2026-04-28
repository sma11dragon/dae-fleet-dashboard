import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN", "FLEET_MANAGER"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  // Latest snapshot for this fleet
  const latest = await queryOne<{
    score: string;
    fuel_efficiency_score: string;
    compliance_score: string;
    subsidy_capture_score: string;
    idle_time_score: string;
    industry_avg_score: string;
    peer_percentile: string;
    ai_coaching_tip: string | null;
    snapshot_date: string;
  }>(
    `SELECT score, fuel_efficiency_score, compliance_score,
            subsidy_capture_score, idle_time_score, industry_avg_score,
            peer_percentile, ai_coaching_tip, snapshot_date
     FROM benchmark_snapshots
     WHERE fleet_company_id = $1
     ORDER BY snapshot_date DESC
     LIMIT 1`,
    [fid]
  );

  // 12-month trend for this fleet
  const trendRows = await query<{
    snapshot_date: string;
    score: string;
    fuel_efficiency_score: string;
    compliance_score: string;
    idle_time_score: string;
    subsidy_capture_score: string;
  }>(
    `SELECT snapshot_date, score, fuel_efficiency_score, compliance_score,
            idle_time_score, subsidy_capture_score
     FROM benchmark_snapshots
     WHERE fleet_company_id = $1
     ORDER BY snapshot_date ASC
     LIMIT 12`,
    [fid]
  );

  // Peer group: latest snapshot per fleet, anonymised
  const peerRows = await query<{
    fleet_company_id: string;
    score: string;
    fuel_efficiency_score: string;
    compliance_score: string;
    idle_time_score: string;
    subsidy_capture_score: string;
    snapshot_date: string;
  }>(
    `SELECT DISTINCT ON (fleet_company_id)
            fleet_company_id, score, fuel_efficiency_score, compliance_score,
            idle_time_score, subsidy_capture_score, snapshot_date
     FROM benchmark_snapshots
     ORDER BY fleet_company_id, snapshot_date DESC`
  );

  // Build peer list — label own fleet, anonymise others
  const peers = peerRows
    .sort((a, b) => parseInt(b.score) - parseInt(a.score))
    .map((r, idx) => {
      const isOwn = r.fleet_company_id === fid;
      return {
        label: isOwn ? "Your Fleet" : `Fleet ${String.fromCharCode(65 + idx)}`,
        isOwn,
        score:               parseInt(r.score),
        fuelEfficiencyScore: parseInt(r.fuel_efficiency_score ?? "0"),
        complianceScore:     parseInt(r.compliance_score      ?? "0"),
        idleTimeScore:       parseInt(r.idle_time_score       ?? "0"),
        subsidyCaptureScore: parseInt(r.subsidy_capture_score ?? "0"),
      };
    });

  // Rank of this fleet among peers
  const ownRank = peers.findIndex((p) => p.isOwn) + 1;

  const trend = trendRows.map((r) => ({
    date:                r.snapshot_date,
    score:               parseInt(r.score),
    fuelEfficiencyScore: parseInt(r.fuel_efficiency_score ?? "0"),
    complianceScore:     parseInt(r.compliance_score      ?? "0"),
    idleTimeScore:       parseInt(r.idle_time_score       ?? "0"),
    subsidyCaptureScore: parseInt(r.subsidy_capture_score ?? "0"),
  }));

  const overallScore         = parseInt(latest?.score                  ?? "0");
  const fuelEfficiencyScore  = parseInt(latest?.fuel_efficiency_score  ?? "0");
  const complianceScore      = parseInt(latest?.compliance_score       ?? "0");
  const subsidyCaptureScore  = parseInt(latest?.subsidy_capture_score  ?? "0");
  const idleTimeScore        = parseInt(latest?.idle_time_score        ?? "0");
  const industryAvgScore     = parseInt(latest?.industry_avg_score     ?? "0");
  const peerPercentile       = parseInt(latest?.peer_percentile        ?? "0");

  // Deterministic coaching tip: use DB value, fall back to weakest dimension
  const dimensions = [
    { key: "fuel",       label: "Fuel Efficiency",  score: fuelEfficiencyScore },
    { key: "compliance", label: "Compliance",        score: complianceScore     },
    { key: "idle",       label: "Idle Time",         score: idleTimeScore       },
    { key: "subsidy",    label: "Subsidy Capture",   score: subsidyCaptureScore },
  ];
  const weakest = dimensions.reduce((a, b) => (a.score < b.score ? a : b));

  const fallbackTips: Record<string, string> = {
    fuel:       "Your fuel efficiency score is the lowest dimension. Consider driver coaching on smooth acceleration and route planning to reduce per-km fuel consumption by 8–12%.",
    compliance: "Compliance is your weakest area. Review active policies and ensure all drivers have completed policy acknowledgement. Off-hours and disallowed fuel type violations are the most common issues.",
    idle:       "Idle time is dragging your score down. Vehicles parked with engines running for over 10 minutes account for the majority of idle cost. Consider a no-idle policy for stops longer than 5 minutes.",
    subsidy:    "Subsidy capture is below potential. Ensure all eligible transactions at approved stations are being tagged correctly and claims are submitted within the KPDN window.",
  };

  const coachingTip = latest?.ai_coaching_tip ?? fallbackTips[weakest.key];

  return NextResponse.json({
    overallScore,
    fuelEfficiencyScore,
    complianceScore,
    subsidyCaptureScore,
    idleTimeScore,
    industryAvgScore,
    peerPercentile,
    snapshotDate:  latest?.snapshot_date ?? null,
    coachingTip,
    weakestDimension: weakest.label,
    trend,
    peers,
    ownRank,
    totalPeers: peers.length,
  });
}
