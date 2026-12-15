import type {
  AdSpend,
  CampaignRow,
  DayPoint,
  Metrics,
  Payment,
  PaymentStatus,
  Totals,
} from "./types";

export const UNATTRIBUTED = "Unattributed";

// A payment counts as booked revenue once it has been charged, even if it was refunded later.
const BOOKED: PaymentStatus[] = ["succeeded", "refunded", "partially_refunded"];

const r2 = (n: number) => Math.round(n * 100) / 100;

export function todayUTC(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function dateRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

export function windows(days: number) {
  const to = todayUTC();
  const from = addDays(to, -(days - 1));
  const prevTo = addDays(from, -1);
  const prevFrom = addDays(prevTo, -(days - 1));
  return { from, to, prevFrom, prevTo };
}

interface Acc {
  campaign: string;
  platform: string;
  spend: number;
  orders: number;
  revenue: number;
  refunds: number;
  fees: number;
}

export function computeMetrics(
  payments: Payment[],
  adSpend: AdSpend[],
  from: string,
  to: string,
): Metrics {
  const campaigns = new Map<string, Acc>();
  const get = (name: string): Acc => {
    let a = campaigns.get(name);
    if (!a) {
      a = { campaign: name, platform: "n/a", spend: 0, orders: 0, revenue: 0, refunds: 0, fees: 0 };
      campaigns.set(name, a);
    }
    return a;
  };

  const daily = new Map<string, DayPoint>();
  for (const date of dateRange(from, to)) {
    daily.set(date, { date, spend: 0, revenue: 0, cash: 0 });
  }

  let failedCount = 0;
  let failedAmount = 0;

  for (const s of adSpend) {
    const day = s.spend_date.slice(0, 10);
    if (day < from || day > to) continue;
    const a = get(s.campaign);
    a.spend += s.spend;
    a.platform = s.platform;
    const d = daily.get(day);
    if (d) d.spend += s.spend;
  }

  for (const p of payments) {
    const day = p.occurred_at.slice(0, 10);
    if (day < from || day > to) continue;

    if (p.status === "failed") {
      failedCount += 1;
      failedAmount += p.amount;
      continue;
    }
    if (!BOOKED.includes(p.status)) continue;

    const a = get(p.campaign ?? UNATTRIBUTED);
    a.orders += 1;
    a.revenue += p.amount;
    a.refunds += p.refunded_amount;
    a.fees += p.fees;

    const d = daily.get(day);
    if (d) {
      d.revenue += p.amount;
      d.cash += p.amount - p.refunded_amount - p.fees;
    }
  }

  const rows: CampaignRow[] = [...campaigns.values()].map((a) => {
    const cash = a.revenue - a.refunds - a.fees;
    return {
      campaign: a.campaign,
      platform: a.platform,
      spend: r2(a.spend),
      orders: a.orders,
      revenue: r2(a.revenue),
      refunds: r2(a.refunds),
      fees: r2(a.fees),
      cash: r2(cash),
      roas: a.spend > 0 ? a.revenue / a.spend : null,
      cashRoas: a.spend > 0 ? cash / a.spend : null,
      cpa: a.spend > 0 && a.orders > 0 ? a.spend / a.orders : null,
      refundRate: a.revenue > 0 ? (a.refunds / a.revenue) * 100 : 0,
    };
  });

  rows.sort((x, y) => {
    if (x.campaign === UNATTRIBUTED) return 1;
    if (y.campaign === UNATTRIBUTED) return -1;
    return y.spend - x.spend || y.revenue - x.revenue;
  });

  const sum = (f: (r: CampaignRow) => number) => rows.reduce((t, r) => t + f(r), 0);
  const spend = sum((r) => r.spend);
  const revenue = sum((r) => r.revenue);
  const refunds = sum((r) => r.refunds);
  const fees = sum((r) => r.fees);
  const cash = revenue - refunds - fees;
  const unattributed = rows.find((r) => r.campaign === UNATTRIBUTED)?.revenue ?? 0;

  const totals: Totals = {
    spend: r2(spend),
    revenue: r2(revenue),
    refunds: r2(refunds),
    fees: r2(fees),
    cash: r2(cash),
    orders: sum((r) => r.orders),
    failedCount,
    failedAmount: r2(failedAmount),
    roas: spend > 0 ? revenue / spend : null,
    cashRoas: spend > 0 ? cash / spend : null,
    net: r2(cash - spend),
    attributedShare: revenue > 0 ? ((revenue - unattributed) / revenue) * 100 : 0,
  };

  return {
    from,
    to,
    totals,
    campaigns: rows,
    daily: [...daily.values()].map((d) => ({
      date: d.date,
      spend: r2(d.spend),
      revenue: r2(d.revenue),
      cash: r2(d.cash),
    })),
  };
}
