import { NextResponse } from "next/server";
import { hasValidApiKey } from "@/lib/auth";
import { generateSample } from "@/lib/sample";
import { getSupabase, isLiveMode } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const CHUNK = 500;

// POST /api/seed copies the sample dataset into your Supabase tables so a live demo has data to show.
// Every sample payment has source = 'sample', so you can remove it later with:
//   delete from payments where source = 'sample';
export async function POST(req: Request) {
  if (!hasValidApiKey(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isLiveMode()) {
    return NextResponse.json(
      { error: "Supabase is not configured, or DATA_MODE is set to sample." },
      { status: 400 },
    );
  }

  const { payments, adSpend } = generateSample();
  const sb = getSupabase();

  try {
    for (let i = 0; i < payments.length; i += CHUNK) {
      const { error } = await sb
        .from("payments")
        .upsert(payments.slice(i, i + CHUNK), { onConflict: "external_id" });
      if (error) throw new Error(`payments: ${error.message}`);
    }
    for (let i = 0; i < adSpend.length; i += CHUNK) {
      const { error } = await sb
        .from("ad_spend")
        .upsert(adSpend.slice(i, i + CHUNK), { onConflict: "spend_date,platform,campaign" });
      if (error) throw new Error(`ad_spend: ${error.message}`);
    }
    return NextResponse.json({ ok: true, payments: payments.length, adSpend: adSpend.length });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Unknown error" }, { status: 500 });
  }
}
