import { NextRequest, NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import { checkDriverVehicleAssignment } from "@/lib/check-assignment";
import { evaluateRules, resolveContextCounters } from "@/lib/rule-engine";

/**
 * Mobile App — NFC tap authorisation.
 *
 * POC shape:  POST { driverId, vehicleId }
 * Production: POST { cardId, nfcNumber }  — nfcNumber resolved via nfc_stickers
 *             table (built in Priority 4 NFC Sticker Provisioning).
 *
 * Returns:
 *   { allowed: true,  isPrimary, plateNo, make, model }
 *   { allowed: false, reason }
 */
export async function POST(req: NextRequest) {
  const body = await req.json() as {
    // POC identifiers (used until full card/nfc system is built)
    driverId?: string;
    vehicleId?: string;
    // Production identifiers (resolved from CMS card + nfc_stickers table)
    cardId?: string;
    nfcNumber?: string;
  };

  let driverId = body.driverId ?? null;
  let vehicleId = body.vehicleId ?? null;

  // ── Production path: resolve cardId → driverId ───────────────────────────
  // TODO (Priority 4): resolve nfcNumber → vehicleId via nfc_stickers table.
  // For now, nfcNumber is treated as vehicleId directly for prototype testing.
  if (!driverId && body.cardId) {
    const driver = await queryOne<{ id: string }>(
      `SELECT id FROM drivers WHERE id = $1`,
      [body.cardId]
    );
    if (!driver) {
      return NextResponse.json({ allowed: false, reason: "Driver account not found" }, { status: 401 });
    }
    driverId = driver.id;
  }

  if (!vehicleId && body.nfcNumber) {
    vehicleId = body.nfcNumber;
  }

  if (!driverId || !vehicleId) {
    return NextResponse.json(
      { allowed: false, reason: "driverId + vehicleId (or cardId + nfcNumber) required" },
      { status: 400 }
    );
  }

  // ── Assignment check ──────────────────────────────────────────────────────
  const check = await checkDriverVehicleAssignment(driverId, vehicleId);
  if (!check.assigned) {
    return NextResponse.json(
      { allowed: false, reason: check.reason ?? "Vehicle not assigned to this driver" },
      { status: 403 }
    );
  }

  // ── Fetch vehicle (needed for rules + response) ───────────────────────────
  const vehicle = await queryOne<{
    plate: string; make: string; model: string;
    fuel_type: string; fleet_company_id: string;
  }>(
    `SELECT plate, make, model, fuel_type, fleet_company_id FROM vehicles WHERE id = $1`,
    [vehicleId]
  );

  // ── Velocity rules evaluation ─────────────────────────────────────────────
  if (vehicle?.fleet_company_id) {
    const counters = await resolveContextCounters(driverId);
    const ruleResult = await evaluateRules(vehicle.fleet_company_id, {
      driverId,
      vehicleId,
      stationId: null,
      fuelType: vehicle.fuel_type,
      timestamp: new Date(),
      ...counters,
    });

    if (ruleResult.allowed === false) {
      return NextResponse.json(
        { allowed: false, reason: ruleResult.reason, ruleId: ruleResult.ruleId },
        { status: 403 }
      );
    }
    if (ruleResult.allowed === "pending") {
      return NextResponse.json(
        { allowed: "pending", reason: ruleResult.reason, ruleId: ruleResult.ruleId },
        { status: 202 }
      );
    }
  }

  // ── Return vehicle info for QR / approval screen ──────────────────────────
  return NextResponse.json({
    allowed: true,
    isPrimary: check.isPrimary,
    plateNo: vehicle?.plate ?? null,
    make: vehicle?.make ?? null,
    model: vehicle?.model ?? null,
    fuelType: vehicle?.fuel_type ?? null,
  });
}
