import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";

const SYSTEM_PROMPT = `You are a fleet management rules expert. The user will describe a fueling control rule in plain English.
Convert it into one or more structured rules using this JSON format:
{
  "name": "string",
  "scope": "fleet|vehicle|driver|driver_vehicle_pair",
  "action": "DENY|WARN|REQUIRE_APPROVAL|NOTIFY",
  "conditions": { "operator": "AND|OR", "conditions": [...] },
  "description": "plain English summary of what this rule does"
}

Available condition fields: station_id, station_brand, fuel_type, time_of_day, day_of_week,
txn_count_today, txn_amount, txn_volume_litres, cumulative_today, cumulative_month,
payment_method, minutes_since_last_fuel, odometer_delta_since_last, gps_distance_from_depot.

Available operators: EQ, NEQ, IN, NOT_IN, GT, GTE, LT, LTE, BETWEEN, NOT_BETWEEN, BEFORE, AFTER.

For time_of_day: use "HH:MM" strings. BETWEEN with overnight span (e.g. 23:00–05:00) is supported.
For IN/NOT_IN: value must be a JSON array.

Return ONLY valid JSON in this format — no markdown, no prose:
{
  "rules": [ { "name": "...", "scope": "...", "action": "...", "conditions": {...}, "description": "..." } ],
  "explanation": "brief summary of what was created and why"
}

If the prompt is ambiguous, still return your best interpretation and note the ambiguity in "explanation".`;

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN", "FLEET_MANAGER"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const { prompt } = body;
  if (!prompt?.trim()) return NextResponse.json({ error: "prompt is required" }, { status: 400 });

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "AI not configured" }, { status: 503 });

  const model = process.env.AI_PROVIDER === "deepseek"
    ? "deepseek/deepseek-chat"
    : "anthropic/claude-3-haiku";

  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://fleet.daeit.com.sg",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user",   content: prompt },
      ],
      temperature: 0.2,
    }),
  });

  if (!response.ok) {
    return NextResponse.json({ error: "AI request failed" }, { status: 502 });
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content ?? "";

  try {
    const parsed = JSON.parse(text);
    return NextResponse.json(parsed);
  } catch {
    // Model returned non-JSON prose — surface raw text so the UI can display it
    return NextResponse.json({ rules: [], explanation: text });
  }
}
