import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN", "FLEET_MANAGER"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const { searchParams } = new URL(request.url);
  const status    = searchParams.get("status")    ?? "";
  const startDate = searchParams.get("startDate") ?? "";
  const endDate   = searchParams.get("endDate")   ?? "";

  const conditions: string[] = ["sc.fleet_company_id = $1"];
  const params: unknown[] = [fid];
  let p = 2;

  if (status) {
    conditions.push(`sc.status = $${p++}`);
    params.push(status);
  }
  if (startDate) {
    conditions.push(`sc.created_at >= $${p++}`);
    params.push(startDate);
  }
  if (endDate) {
    conditions.push(`sc.created_at < ($${p++}::date + INTERVAL '1 day')`);
    params.push(endDate);
  }

  const where = conditions.join(" AND ");

  const fleetRow = await queryOne<{ name: string }>(
    `SELECT name FROM fleet_companies WHERE id = $1`,
    [fid]
  );

  const rows = await query<{
    kpdn_ref: string | null;
    vehicle_plate: string;
    driver_ic: string;
    driver_name: string;
    fuel_type: string;
    liters_claimed: string;
    subsidy_rate_myr: string;
    amount_myr: string;
    fueled_at: string;
    receipt_no: string | null;
    station_name: string | null;
    status: string;
    submitted_at: string | null;
    approved_at: string | null;
  }>(
    `SELECT
       sc.kpdn_ref,
       v.plate  AS vehicle_plate,
       d.ic_number AS driver_ic,
       d.full_name AS driver_name,
       sc.fuel_type,
       sc.liters_claimed,
       sc.subsidy_rate_myr,
       sc.amount_myr,
       t.fueled_at,
       t.receipt_no,
       s.name AS station_name,
       sc.status,
       sc.submitted_at,
       sc.approved_at
     FROM subsidy_claims sc
     JOIN vehicles     v  ON v.id  = sc.vehicle_id
     JOIN drivers      d  ON d.id  = sc.driver_id
     JOIN transactions t  ON t.id  = sc.transaction_id
     LEFT JOIN stations s ON s.id  = t.station_id
     WHERE ${where}
     ORDER BY t.fueled_at DESC`,
    params
  );

  const fleetName = fleetRow?.name ?? "Fleet";

  const csvLines: string[] = [
    // KPDN header block
    `# KPDN Fuel Subsidy Claim Export`,
    `# Fleet: ${fleetName}`,
    `# Export Date: ${new Date().toISOString().split("T")[0]}`,
    `# Total Records: ${rows.length}`,
    `#`,
    [
      "KPDN_REF",
      "VEHICLE_NO",
      "DRIVER_IC",
      "DRIVER_NAME",
      "FUEL_TYPE",
      "LITERS",
      "SUBSIDY_RATE_MYR",
      "SUBSIDY_AMOUNT_MYR",
      "TRANSACTION_DATE",
      "RECEIPT_NO",
      "STATION",
      "STATUS",
      "SUBMITTED_AT",
      "APPROVED_AT",
    ].join(","),
  ];

  for (const r of rows) {
    const fueledDate = r.fueled_at ? new Date(r.fueled_at).toISOString().split("T")[0] : "";
    const submDate   = r.submitted_at ? new Date(r.submitted_at).toISOString().split("T")[0] : "";
    const apprvDate  = r.approved_at  ? new Date(r.approved_at).toISOString().split("T")[0]  : "";

    const row = [
      r.kpdn_ref        ?? "",
      r.vehicle_plate,
      r.driver_ic,
      `"${r.driver_name.replace(/"/g, '""')}"`,
      r.fuel_type,
      parseFloat(r.liters_claimed).toFixed(3),
      parseFloat(r.subsidy_rate_myr).toFixed(4),
      parseFloat(r.amount_myr).toFixed(2),
      fueledDate,
      r.receipt_no      ?? "",
      r.station_name    ? `"${r.station_name.replace(/"/g, '""')}"` : "",
      r.status.toUpperCase(),
      submDate,
      apprvDate,
    ].join(",");

    csvLines.push(row);
  }

  const csv = csvLines.join("\n");
  const filename = `kpdn_subsidy_${fleetName.replace(/\s+/g, "_")}_${new Date().toISOString().split("T")[0]}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
