import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.role ?? "";
  if (!["FLEET_ADMIN", "FLEET_MANAGER", "SUPER_ADMIN", "COMPANY_ADMIN"].includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Determine which country's stations to show.
  // SUPER_ADMIN and COMPANY_ADMIN see all stations.
  // Fleet roles are scoped to the country of their fleet company's primary fuel company.
  let countryFilter = "";
  const params: unknown[] = [];

  if (["FLEET_ADMIN", "FLEET_MANAGER", "DRIVER"].includes(role)) {
    const fleetCompanyId = session.user.fleetCompanyId ?? null;
    if (fleetCompanyId) {
      params.push(fleetCompanyId);
      countryFilter = `
        AND c.country_code = (
          SELECT co.country_code
          FROM fleet_companies fc
          JOIN companies co ON co.id = fc.fuel_company_id
          WHERE fc.id = $1
        )`;
    }
  }

  const rows = await query<{
    id: string;
    name: string;
    address: string | null;
    lat: string;
    lng: string;
    company_id: string;
    company_name: string;
  }>(
    `SELECT s.id, s.name, s.address,
            s.lat::text, s.lng::text,
            s.company_id,
            c.name AS company_name
     FROM stations s
     JOIN companies c ON s.company_id = c.id
     WHERE s.is_active = true
       AND s.lat IS NOT NULL
       AND s.lng IS NOT NULL
       ${countryFilter}
     ORDER BY s.name`,
    params
  );

  return NextResponse.json({ stations: rows });
}
