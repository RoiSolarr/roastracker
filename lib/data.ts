import { addDays } from "./metrics";
import { generateSample } from "./sample";
import { getSupabase, isLiveMode } from "./supabase";
import type { AdSpend, Payment } from "./types";

export interface LoadedData {
  mode: "sample" | "live";
  payments: Payment[];
  adSpend: AdSpend[];
}

const PAGE = 1000;

// Supabase returns at most 1000 rows per request, so read in pages.
async function fetchAll<T>(
  run: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < 50_000; from += PAGE) {
    const { data, error } = await run(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < PAGE) break;
  }
  return out;
}

export async function loadData(from: string, to: string): Promise<LoadedData> {
  if (!isLiveMode()) {
    const sample = generateSample();
    return {
      mode: "sample",
      payments: sample.payments.filter((p) => {
        const d = p.occurred_at.slice(0, 10);
        return d >= from && d <= to;
      }),
      adSpend: sample.adSpend.filter((s) => s.spend_date >= from && s.spend_date <= to),
    };
  }

  const sb = getSupabase();
  const startIso = `${from}T00:00:00Z`;
  const endIso = `${addDays(to, 1)}T00:00:00Z`;

  const [payments, adSpend] = await Promise.all([
    fetchAll<Payment>((a, b) =>
      sb
        .from("payments")
        .select("external_id, occurred_at, amount, refunded_amount, fees, status, campaign, product, source")
        .gte("occurred_at", startIso)
        .lt("occurred_at", endIso)
        .order("occurred_at", { ascending: true })
        .range(a, b),
    ),
    fetchAll<AdSpend>((a, b) =>
      sb
        .from("ad_spend")
        .select("spend_date, platform, campaign, spend")
        .gte("spend_date", from)
        .lte("spend_date", to)
        .order("spend_date", { ascending: true })
        .range(a, b),
    ),
  ]);

  return {
    mode: "live",
    payments: payments.map((p) => ({
      ...p,
      amount: Number(p.amount),
      refunded_amount: Number(p.refunded_amount),
      fees: Number(p.fees),
    })),
    adSpend: adSpend.map((s) => ({ ...s, spend: Number(s.spend) })),
  };
}
