import { NextResponse } from "next/server";
import { buildAlert, getThreshold } from "@/lib/alerts";
import { hasValidApiKey } from "@/lib/auth";
import { loadData } from "@/lib/data";
import { computeMetrics, windows } from "@/lib/metrics";

export const dynamic = "force-dynamic";

// GET /api/metrics?days=7  (send the x-api-key header)
// Used by the n8n daily check. The "alert" and "message" fields are ready to post to Slack.
export async function GET(req: Request) {
  if (!hasValidApiKey(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const requested = Number(new URL(req.url).searchParams.get("days"));
  const days = Number.isInteger(requested) && requested >= 1 && requested <= 365 ? requested : 7;
  const { from, to } = windows(days);

  try {
    const data = await loadData(from, to);
    const metrics = computeMetrics(data.payments, data.adSpend, from, to);
    const result = buildAlert(metrics, days, getThreshold());
    return NextResponse.json({
      mode: data.mode,
      days,
      from,
      to,
      alert: result.alert,
      threshold: result.threshold,
      message: result.message,
      totals: metrics.totals,
      campaigns: metrics.campaigns,
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Unknown error" }, { status: 500 });
  }
}
