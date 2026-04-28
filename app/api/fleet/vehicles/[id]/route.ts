import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6_371_000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

type Context = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Context) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN", "FLEET_MANAGER"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const vehicle = await queryOne<{
    id: string; plate: string; make: string; model: string; year: number;
    fuel_type: string; status: string; odometer_km: string; fuel_level_pct: number | null;
    tank_capacity_l: number; last_lat: string | null; last_lng: string | null;
    last_gps_at: string | null; driver_id: string | null; driver_name: string | null;
    driver_status: string | null; driver_phone: string | null; created_at: string;
    has_fuel_sensor: boolean;
  }>(
    `SELECT v.id, v.plate, v.make, v.model, v.year, v.fuel_type, v.status,
            v.odometer_km, v.fuel_level_pct, v.tank_capacity_l,
            v.last_lat, v.last_lng, v.last_gps_at, v.created_at,
            v.has_fuel_sensor,
            d.id        AS driver_id,
            d.full_name AS driver_name,
            d.status    AS driver_status,
            d.phone     AS driver_phone
     FROM vehicles v
     LEFT JOIN drivers d ON d.id = v.driver_id
     WHERE v.id = $1 AND v.fleet_company_id = $2`,
    [id, fid]
  );
  if (!vehicle) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const transactions = await query<{
    id: string; fueled_at: string; driver_name: string | null; station_name: string | null;
    fuel_type: string; liters: string; unit_price_myr: string; total_myr: string;
    odometer_km: string | null; subsidy_eligible: boolean; is_anomaly: boolean;
    anomaly_reason: string | null; payment_method: string;
  }>(
    `SELECT t.id, t.fueled_at, d.full_name AS driver_name, s.name AS station_name,
            t.fuel_type, t.liters, t.unit_price_myr, t.total_myr, t.odometer_km,
            t.subsidy_eligible, t.is_anomaly, t.anomaly_reason, t.payment_method
     FROM transactions t
     LEFT JOIN drivers d ON d.id = t.driver_id
     LEFT JOIN stations s ON s.id = t.station_id
     WHERE t.vehicle_id = $1
     ORDER BY t.fueled_at DESC
     LIMIT 20`,
    [id]
  );

  const rawSeries = await query<{
    fueled_at: string; odometer_km: string; liters: string;
    prev_odometer: string | null; gps_km: string | null;
  }>(
    `WITH series AS (
       SELECT fueled_at,
              odometer_km::numeric  AS odometer_km,
              liters::numeric       AS liters,
              gps_km,
              LAG(odometer_km::numeric) OVER (ORDER BY fueled_at ASC) AS prev_odometer
       FROM transactions
       WHERE vehicle_id = $1 AND odometer_km IS NOT NULL
     )
     SELECT * FROM series ORDER BY fueled_at ASC`,
    [id]
  );

  const efficiencySeries = rawSeries.slice(-30).map((r) => {
    const odo     = parseFloat(r.odometer_km);
    const prev    = r.prev_odometer != null ? parseFloat(r.prev_odometer) : null;
    const liters  = parseFloat(r.liters);
    const odoKm   = prev !== null && odo > prev ? parseFloat((odo - prev).toFixed(1)) : null;
    const gpsKm   = r.gps_km != null ? parseFloat(r.gps_km) : null;
    const efficiency =
      odoKm !== null && liters > 0
        ? parseFloat((odoKm / liters).toFixed(2))
        : null;
    // GPS vs odometer discrepancy percentage (positive = GPS showed more km than odo)
    const gpsDeltaPct =
      odoKm !== null && odoKm > 0 && gpsKm !== null
        ? parseFloat((((gpsKm - odoKm) / odoKm) * 100).toFixed(1))
        : null;
    return { date: r.fueled_at, odometer: odo, liters, efficiency, odoKm, gpsKm, gpsDeltaPct };
  });

  // ── Fuel cycle analysis (fill integrity + anomaly intelligence) ──────────
  const allFills = await query<{
    fueled_at: string; liters: string; odometer_km: string | null;
    is_anomaly: boolean; anomaly_reason: string | null; station_name: string | null;
  }>(
    `SELECT t.fueled_at, t.liters, t.odometer_km, t.is_anomaly, t.anomaly_reason,
            s.name AS station_name
     FROM transactions t
     LEFT JOIN stations s ON s.id = t.station_id
     WHERE t.vehicle_id = $1
     ORDER BY t.fueled_at ASC LIMIT 30`,
    [id]
  );

  const rawCycles = allFills.map((t, i) => {
    const prev = i > 0 ? allFills[i - 1] : null;
    const liters = parseFloat(t.liters);
    const odo = t.odometer_km ? parseFloat(t.odometer_km) : null;
    const prevOdo = prev?.odometer_km ? parseFloat(prev.odometer_km) : null;
    const kmDriven = odo && prevOdo && odo > prevOdo ? Math.round(odo - prevOdo) : null;
    const efficiency = kmDriven && liters > 0 ? parseFloat((kmDriven / liters).toFixed(2)) : null;
    return {
      fueled_at: t.fueled_at,
      liters_filled: parseFloat(liters.toFixed(1)),
      km_driven: kmDriven,
      efficiency_kmpl: efficiency,
      is_anomaly: t.is_anomaly,
      anomaly_reason: t.anomaly_reason,
      station_name: t.station_name,
    };
  });

  const validEffs = rawCycles
    .filter(c => c.efficiency_kmpl !== null && !c.is_anomaly)
    .map(c => c.efficiency_kmpl!);
  const avgEff = validEffs.length
    ? validEffs.reduce((a, b) => a + b, 0) / validEffs.length
    : null;
  const stdDev = avgEff && validEffs.length > 1
    ? Math.sqrt(validEffs.reduce((sum, e) => sum + (e - avgEff) ** 2, 0) / validEffs.length)
    : null;

  const fuelCycles = rawCycles.slice(-15).map(c => {
    const expectedLiters = c.km_driven && avgEff
      ? parseFloat((c.km_driven / avgEff).toFixed(1))
      : null;
    const discrepancyPct = expectedLiters && expectedLiters > 0
      ? parseFloat((((c.liters_filled - expectedLiters) / expectedLiters) * 100).toFixed(1))
      : null;
    return { ...c, expected_liters: expectedLiters, discrepancy_pct: discrepancyPct };
  });

  // Rule-based anomaly intelligence
  type AlertSeverity = "high" | "medium" | "low";
  const vehicleAlerts: {
    severity: AlertSeverity; type: string; title: string; detail: string;
    possible_causes: string[]; suggested_action: string; detected_at: string;
  }[] = [];

  const recent = fuelCycles.slice(-10);

  if (avgEff && stdDev) {
    const threshold = avgEff - 2 * stdDev;
    const worst = recent
      .filter(c => c.efficiency_kmpl !== null && c.efficiency_kmpl < threshold)
      .sort((a, b) => (a.efficiency_kmpl ?? 99) - (b.efficiency_kmpl ?? 99))[0];
    if (worst) {
      vehicleAlerts.push({
        severity: "high", type: "low_efficiency",
        title: "Fuel efficiency significantly below vehicle average",
        detail: `Fill on ${new Date(worst.fueled_at).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" })}: ${worst.efficiency_kmpl} km/L vs vehicle average of ${avgEff.toFixed(1)} km/L (${Math.round((1 - worst.efficiency_kmpl! / avgEff) * 100)}% below average).`,
        possible_causes: [
          "Fuel pilferage between fills — fuel removed from tank without a recorded transaction",
          "Engine or fuel injector degradation causing excessive consumption",
          "Vehicle operating under heavy overload or severe gradient (quarry, construction site)",
          "Extended engine idling — fuel consumed without odometer increase",
        ],
        suggested_action: "Cross-reference GPS trip data with driver logs for this period. Inspect vehicle for fuel leaks or injector wear. If routine off-road or quarry use, document this in the vehicle profile.",
        detected_at: worst.fueled_at,
      });
    }
  }

  const overfills = recent.filter(c => c.discrepancy_pct !== null && c.discrepancy_pct > 40);
  for (const fill of overfills.slice(0, 2)) {
    vehicleAlerts.push({
      severity: "medium", type: "overfill",
      title: "Fill volume significantly exceeds expected consumption",
      detail: `${fill.liters_filled}L dispensed on ${new Date(fill.fueled_at).toLocaleDateString("en-MY", { day: "numeric", month: "short" })} but expected ~${fill.expected_liters}L based on ${fill.km_driven} km driven at vehicle average ${avgEff?.toFixed(1)} km/L.`,
      possible_causes: [
        "Inflated fill volume at pump — fraudulent dispenser reading or manual override",
        "Vehicle idling extensively between fills (fuel consumed, no odometer change recorded)",
        "Odometer reading missing or incorrect at a previous fill",
      ],
      suggested_action: "Verify physical fuel receipt against system entry. Request station pump calibration certificate. Review GPS for extended engine-on idle stops between fills.",
      detected_at: fill.fueled_at,
    });
  }

  const anomalyCount = recent.filter(c => c.is_anomaly).length;
  if (anomalyCount >= 3) {
    vehicleAlerts.push({
      severity: "high", type: "pattern",
      title: `Recurring anomalies: ${anomalyCount} of last ${recent.length} fills flagged`,
      detail: `Multiple consecutive anomaly flags suggest a systematic issue, not an isolated incident.`,
      possible_causes: [
        "Systematic fuel pilferage by the assigned driver or at a specific station",
        "Persistent mechanical issue — fuel tank leak or injection system fault",
        "Vehicle consistently operated beyond its rated conditions",
      ],
      suggested_action: "Reassign the vehicle to a different driver as a control test. Switch stations for the next 2 fills. Schedule a full fuel system inspection.",
      detected_at: recent.filter(c => c.is_anomaly).slice(-1)[0]?.fueled_at ?? new Date().toISOString(),
    });
  }

  if (stdDev && avgEff && validEffs.length >= 4 && stdDev / avgEff > 0.35) {
    vehicleAlerts.push({
      severity: "low", type: "variance",
      title: "High efficiency variance — possible uneven terrain operation",
      detail: `Efficiency ranges ${Math.min(...validEffs).toFixed(1)}–${Math.max(...validEffs).toFixed(1)} km/L across recent fills (avg ${avgEff.toFixed(1)} km/L, CV ${Math.round(stdDev / avgEff * 100)}%).`,
      possible_causes: [
        "Vehicle operates on uneven terrain (quarry, construction site) — tank tilt distorts fuel height readings",
        "Highly varied load weights across trips",
        "Mixed duty cycles: some trips highway, others short urban stop-start",
      ],
      suggested_action: "If this vehicle regularly operates in a quarry or on steep gradients, this variance is expected. Consider a tilt-compensated fuel sensor. Document operating conditions in the vehicle profile.",
      detected_at: new Date().toISOString(),
    });
  }

  // ── Fuel sensor readings (only for sensor-equipped vehicles) ────────────────
  type RawReading = { received_at: string; payload: { volume_l: number; temp_c: number; height_mm: number; state: string } };
  let sensorReadings: { ts: string; volume_l: number; temp_c: number; height_mm: number; state: string }[] = [];
  let sensorEvents:   { ts: string; type: "refill" | "drain" | "unrecorded_refill" | "unrecorded_refill_at_station"; delta_l: number; suspicious: boolean; ai_suggestion?: string; near_station?: { name: string; distance_m: number } }[] = [];

  if (vehicle.has_fuel_sensor) {
    const rawReadings = await query<RawReading>(
      `SELECT received_at, payload
       FROM iot_events
       WHERE vehicle_id = $1 AND event_type = 'fuel_level'
       ORDER BY received_at ASC
       LIMIT 600`,
      [id]
    );

    sensorReadings = rawReadings.map(r => ({
      ts:        r.received_at,
      volume_l:  r.payload.volume_l,
      temp_c:    r.payload.temp_c,
      height_mm: r.payload.height_mm,
      state:     r.payload.state,
    }));

    // Detect events between consecutive readings.
    // gapMinutes: time between this and the previous reading.
    //   > 120 min → the vehicle was off (session gap) — refills after long gaps
    //   are level differences caused by the overnight break, not real fill events.
    // lastDrainTs: suppress the false-refill reading that immediately follows a
    //   drain spike (the sawtooth formula snaps back to its nominal value within
    //   one 30-min interval after the drain reading).
    let lastDrainTs: number | null = null;
    for (let i = 1; i < sensorReadings.length; i++) {
      const delta       = sensorReadings[i].volume_l - sensorReadings[i - 1].volume_l;
      const gapMs       = new Date(sensorReadings[i].ts).getTime() - new Date(sensorReadings[i - 1].ts).getTime();
      const gapMinutes  = gapMs / 60_000;
      const currentTs   = new Date(sensorReadings[i].ts).getTime();

      if (delta > 15) {
        const msSinceLastDrain = lastDrainTs !== null ? currentTs - lastDrainTs : Infinity;
        if (msSinceLastDrain < 90 * 60_000) {
          // Suppress snap-back immediately after a drain spike
        } else if (gapMinutes < 120) {
          // Within same session → normal refill
          sensorEvents.push({ ts: sensorReadings[i].ts, type: "refill", delta_l: parseFloat(delta.toFixed(1)), suspicious: false });
        } else {
          // Across a session gap → fuel level rose while vehicle was parked/off
          // Not recorded as a transaction in the system — suspicious
          const absDelta = parseFloat(delta.toFixed(1));
          const dateStr  = new Date(sensorReadings[i].ts).toLocaleString("en-MY", {
            day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kuala_Lumpur",
          });
          const ai_suggestion = `Fuel level rose ${absDelta} L while the vehicle was parked (session gap of ${Math.round(gapMinutes / 60)} h, detected at ${dateStr} MYT) with no corresponding fill transaction in the system. This may indicate an unrecorded refueling — verify with the driver, check physical receipts, and review any station or CCTV logs for the parking period.`;
          sensorEvents.push({ ts: sensorReadings[i].ts, type: "unrecorded_refill", delta_l: absDelta, suspicious: true, ai_suggestion });
        }
      } else if (delta < -20) {
        // Expected max consumption per 30-min interval ≈ 5 L — sharper drops are suspicious
        const mytHour = new Date(currentTs + 8 * 3_600_000).getUTCHours();
        const isNightGap  = gapMinutes > 240;
        const isLateHour  = mytHour >= 21 || mytHour <= 5;
        const isNight     = isNightGap || isLateHour;
        const isLarge     = delta <= -40;
        const absDelta    = Math.abs(parseFloat(delta.toFixed(1)));
        const timeStr     = new Date(sensorReadings[i].ts).toLocaleString("en-MY", {
          hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kuala_Lumpur",
        });

        let ai_suggestion: string;
        if (isNight && isLarge) {
          ai_suggestion = `Possible fuel theft. Volume dropped ${absDelta} L at ${timeStr} MYT while vehicle was parked. Cross-check with CCTV footage and station logs for that time window.`;
        } else if (isNight) {
          ai_suggestion = `Unexplained overnight drain (${absDelta} L). Could be siphoning or a sensor fault. Inspect the fuel cap seal and compare with the odometer reading from the next trip.`;
        } else if (isLarge) {
          ai_suggestion = `Rapid drain during operating hours — volume dropped ${absDelta} L at ${timeStr} MYT. May indicate a fuel leak, open cap during transit, or deliberate siphoning at a stop. Check route and driver log for that period.`;
        } else {
          ai_suggestion = `Higher-than-expected consumption spike (${absDelta} L at ${timeStr} MYT). Could be harsh driving, heavy load, extended idling, or a brief sensor glitch. Verify with the driver's trip report.`;
        }

        sensorEvents.push({ ts: sensorReadings[i].ts, type: "drain", delta_l: parseFloat(delta.toFixed(1)), suspicious: true, ai_suggestion });
        lastDrainTs = currentTs;
      }
    }
  }

  // ── GPS proximity check: reclassify unrecorded_refill events near a known station ──
  const unrecordedEvents = sensorEvents.filter(e => e.type === "unrecorded_refill");
  if (unrecordedEvents.length > 0) {
    const stations = await query<{ name: string; lat: string; lng: string }>(
      `SELECT name, lat::text AS lat, lng::text AS lng
       FROM stations
       WHERE lat IS NOT NULL AND lng IS NOT NULL AND is_active = true
       LIMIT 500`,
      []
    );

    for (const ev of unrecordedEvents) {
      const ping = await queryOne<{ lat: string; lng: string }>(
        `SELECT lat::text AS lat, lng::text AS lng
         FROM gps_pings
         WHERE vehicle_id = $1
           AND pinged_at BETWEEN $2::timestamptz - INTERVAL '30 minutes'
                             AND $2::timestamptz + INTERVAL '30 minutes'
         ORDER BY ABS(EXTRACT(EPOCH FROM (pinged_at - $2::timestamptz))) ASC
         LIMIT 1`,
        [id, ev.ts]
      );
      if (!ping) continue;

      const vLat = parseFloat(ping.lat);
      const vLng = parseFloat(ping.lng);
      let nearest: { name: string; distance_m: number } | null = null;

      for (const s of stations) {
        const d = haversineMeters(vLat, vLng, parseFloat(s.lat), parseFloat(s.lng));
        if (d <= 25 && (nearest === null || d < nearest.distance_m)) {
          nearest = { name: s.name, distance_m: Math.round(d) };
        }
      }

      if (nearest) {
        ev.type = "unrecorded_refill_at_station";
        ev.near_station = nearest;
        ev.ai_suggestion = `Fuel level rose +${ev.delta_l} L while vehicle was parked within ${nearest.distance_m} m of ${nearest.name}. The vehicle's GPS position matches a known fuel station. Cross-check with station pump logs or request a receipt from the driver to confirm whether a transaction was made but not recorded in the system.`;
      }
    }
  }

  return NextResponse.json({
    vehicle, transactions, efficiencySeries,
    fuelCycles, vehicleAlerts,
    avgEfficiency: avgEff ? parseFloat(avgEff.toFixed(2)) : null,
    sensorReadings, sensorEvents,
  });
}

export async function PATCH(req: NextRequest, { params }: Context) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const body = await req.json() as Partial<{
    plate: string; make: string; model: string; year: number;
    fuel_type: string; status: string; odometer_km: number;
  }>;

  const sets: string[] = [];
  const vals: unknown[] = [];

  if (body.plate       !== undefined) { sets.push(`plate = $${vals.length + 1}`);       vals.push(body.plate.toUpperCase().trim()); }
  if (body.make        !== undefined) { sets.push(`make = $${vals.length + 1}`);        vals.push(body.make); }
  if (body.model       !== undefined) { sets.push(`model = $${vals.length + 1}`);       vals.push(body.model); }
  if (body.year        !== undefined) { sets.push(`year = $${vals.length + 1}`);        vals.push(body.year); }
  if (body.fuel_type   !== undefined) { sets.push(`fuel_type = $${vals.length + 1}`);   vals.push(body.fuel_type); }
  if (body.status      !== undefined) { sets.push(`status = $${vals.length + 1}`);      vals.push(body.status); }
  if (body.odometer_km !== undefined) { sets.push(`odometer_km = $${vals.length + 1}`); vals.push(body.odometer_km); }

  if (sets.length === 0) return NextResponse.json({ error: "Nothing to update" }, { status: 400 });

  sets.push(`updated_at = now()`);
  const idIdx  = vals.length + 1;
  const fidIdx = vals.length + 2;
  vals.push(id, fid);

  await queryOne(
    `UPDATE vehicles SET ${sets.join(", ")} WHERE id = $${idIdx} AND fleet_company_id = $${fidIdx} RETURNING id`,
    vals
  );

  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: Context) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  await queryOne(
    `UPDATE vehicles SET status = 'offline', updated_at = now()
     WHERE id = $1 AND fleet_company_id = $2`,
    [id, fid]
  );

  return NextResponse.json({ ok: true });
}
