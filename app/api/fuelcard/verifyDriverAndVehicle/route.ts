import { NextRequest, NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import { checkDriverVehicleAssignment } from "@/lib/check-assignment";
import { evaluateRules, resolveContextCounters } from "@/lib/rule-engine";

/**
 * Sunmi EDC — Fleet Card API: verifyDriverAndVehicle
 *
 * Called by the Sunmi terminal after scanning the QR from the driver's phone.
 * Mirrors the legacy CMS Fleet Card API contract.
 *
 * Request:  POST { cardId, nfcNumber }
 * Response (success):  { code: 1, plateNo, make, model, isPrimary }
 * Response (rejected): { code: 0, message }
 *
 * nfcNumber resolution: currently treated as vehicleId (POC).
 * Will resolve via nfc_stickers table once Priority 4 NFC sticker
 * provisioning is complete.
 */
export async function POST(req: NextRequest) {
  const body = await req.json() as { cardId?: string; nfcNumber?: string };

  if (!body.cardId || !body.nfcNumber) {
    return NextResponse.json({ code: 0, message: "cardId and nfcNumber are required" }, { status: 400 });
  }

  // ── Resolve driver from cardId ────────────────────────────────────────────
  // Production: cardId is the fleet card session token from /fuelcard/login.
  // POC: cardId is treated as driverId directly.
  const driver = await queryOne<{ id: string; full_name: string; status: string }>(
    `SELECT id, full_name, status FROM drivers WHERE id = $1`,
    [body.cardId]
  );
  if (!driver) {
    return NextResponse.json({ code: 0, message: "Driver account not found" }, { status: 401 });
  }
  if (driver.status === "suspended") {
    return NextResponse.json({ code: 0, message: "Driver account is suspended" }, { status: 403 });
  }

  // ── Resolve vehicle from nfcNumber via nfc_stickers ────────────────────
  const sticker = await queryOne<{ status: string; vehicle_id: string | null }>(
    `SELECT status, vehicle_id FROM nfc_stickers WHERE nfc_number = $1`,
    [body.nfcNumber]
  );
  if (!sticker) {
    return NextResponse.json({ code: 0, message: "NFC tag not registered" }, { status: 404 });
  }
  if (sticker.status === "registered") {
    return NextResponse.json({ code: 0, message: "NFC tag not yet activated" }, { status: 403 });
  }
  if (sticker.status === "destroyed") {
    return NextResponse.json({ code: 0, message: "NFC tag has been retired" }, { status: 403 });
  }
  if (!sticker.vehicle_id) {
    return NextResponse.json({ code: 0, message: "NFC tag not linked to a vehicle" }, { status: 404 });
  }

  const vehicle = await queryOne<{
    id: string; plate: string; make: string; model: string;
    status: string; fuel_type: string; fleet_company_id: string;
  }>(
    `SELECT id, plate, make, model, status, fuel_type, fleet_company_id FROM vehicles WHERE id = $1`,
    [sticker.vehicle_id]
  );
  if (!vehicle) {
    return NextResponse.json({ code: 0, message: "Vehicle not found" }, { status: 404 });
  }
  if (vehicle.status === "offline") {
    return NextResponse.json({ code: 0, message: "Vehicle is offline" }, { status: 403 });
  }

  // ── Assignment check ──────────────────────────────────────────────────────
  const check = await checkDriverVehicleAssignment(driver.id, vehicle.id);
  if (!check.assigned) {
    return NextResponse.json(
      { code: 0, message: "Vehicle not assigned to this driver" },
      { status: 403 }
    );
  }

  // ── Velocity rules evaluation ─────────────────────────────────────────────
  const counters = await resolveContextCounters(driver.id);
  const ruleResult = await evaluateRules(vehicle.fleet_company_id, {
    driverId: driver.id,
    vehicleId: vehicle.id,
    stationId: null,
    fuelType: vehicle.fuel_type,
    timestamp: new Date(),
    ...counters,
  });

  if (ruleResult.allowed === false) {
    return NextResponse.json(
      { code: 0, message: ruleResult.reason ?? "Transaction blocked by policy" },
      { status: 403 }
    );
  }
  if (ruleResult.allowed === "pending") {
    return NextResponse.json(
      { code: 0, message: ruleResult.reason ?? "Manager approval required" },
      { status: 403 }
    );
  }

  // ── Success — return plateNo as per legacy CMS contract ──────────────────
  return NextResponse.json({
    code: 1,
    plateNo: vehicle.plate,
    make: vehicle.make,
    model: vehicle.model,
    fuelType: vehicle.fuel_type,
    isPrimary: check.isPrimary,
    driverName: driver.full_name,
  });
}
