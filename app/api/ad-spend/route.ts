import { NextResponse } from "next/server";
import { hasValidApiKey } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";
import type { AdSpend } from "@/lib/types";

export const dynamic = "force-dynamic";

function parseRow(input: unknown): AdSpend | string {
  if (!input || typeof input !== "object") return "each row must be an object";
  const r = input as Record<string, unknown>;
  const date = typeof r.spend_date === "string" ? r.spend_date.slice(0, 10) : "";
  const platform = typeof r.platform === "string" ? r.platform.trim().toLowerCase() : "";
  const campaign = typeof r.campaign === "string" ? r.campaign.trim() : "";
  const spend = Number(r.spend);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "spend_date must look like 2026-12-14";
  if (!platform) return "platform is required (meta, google, tiktok, ...)";
  if (!campaign) return "campaign is required";
  if (!Number.isFinite(spend) || spend < 0) return "spend must be a number of 0 or more";
  return { spend_date: date, platform, campaign, spend: Math.round(spend * 100) / 100 };
}

// Body: one row, an array of rows, or { "rows": [...] }.
// Campaign names must match the utm_campaign value your checkout passes to Whop.
export async function POST(req: Request) {
  if (!hasValidApiKey(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body is not valid JSON" }, { status: 400 });
  }

  const list = Array.isArray(body)
    ? body
    : body && typeof body === "object" && Array.isArray((body as { rows?: unknown }).rows)
      ? (body as { rows: unknown[] }).rows
      : [body];

  if (list.length === 0 || list.length > 1000) {
    return NextResponse.json({ error: "Send between 1 and 1000 rows" }, { status: 400 });
  }

  const rows: AdSpend[] = [];
  for (const [i, item] of list.entries()) {
    const parsed = parseRow(item);
    if (typeof parsed === "string") {
      return NextResponse.json({ error: `Row ${i + 1}: ${parsed}` }, { status: 400 });
    }
    rows.push(parsed);
  }

  try {
    const { error } = await getSupabase()
      .from("ad_spend")
      .upsert(rows, { onConflict: "spend_date,platform,campaign" });
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true, saved: rows.length });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Unknown error" }, { status: 500 });
  }
}
