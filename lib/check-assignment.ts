import { queryOne } from "@/lib/db";

export interface AssignmentCheckResult {
  assigned: boolean;
  isPrimary: boolean;
  reason?: string;
}

/**
 * Check whether driverId has an active assignment to vehicleId.
 * Called at NFC tap time and Sunmi EDC verifyDriverAndVehicle.
 */
export async function checkDriverVehicleAssignment(
  driverId: string,
  vehicleId: string
): Promise<AssignmentCheckResult> {
  const row = await queryOne<{ id: string; is_primary: boolean }>(
    `SELECT id, is_primary
     FROM driver_vehicle_assignments
     WHERE driver_id  = $1
       AND vehicle_id = $2
       AND valid_from <= now()
       AND (valid_until IS NULL OR valid_until > now())
     LIMIT 1`,
    [driverId, vehicleId]
  );

  if (!row) {
    return { assigned: false, isPrimary: false, reason: "Vehicle not assigned to this driver" };
  }

  return { assigned: true, isPrimary: row.is_primary };
}
