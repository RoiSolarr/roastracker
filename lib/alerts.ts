import { ratio, usd } from "./format";
import type { CampaignRow, Metrics } from "./types";

export function getThreshold(): number {
  const n = Number(process.env.ROAS_ALERT_THRESHOLD);
  return Number.isFinite(n) && n > 0 ? n : 2;
}

export interface AlertResult {
  alert: boolean;
  threshold: number;
  offenders: CampaignRow[];
  message: string;
}

export function buildAlert(metrics: Metrics, days: number, threshold: number): AlertResult {
  const { totals } = metrics;
  const offenders = metrics.campaigns.filter(
    (c) => c.spend > 0 && c.cashRoas !== null && c.cashRoas < threshold,
  );
  const losing = offenders.filter((c) => (c.cashRoas ?? 0) < 1);
  const overallLow = totals.cashRoas !== null && totals.cashRoas < threshold;
  const alert = overallLow || losing.length > 0;

  const lines = [
    `ROAS check, last ${days} days: cash ROAS ${ratio(totals.cashRoas)} (target ${threshold.toFixed(2)}x).`,
    `Spend ${usd(totals.spend)}, cash collected ${usd(totals.cash)}, net after ads ${usd(totals.net)}.`,
  ];
  if (offenders.length > 0) {
    lines.push(
      "Below target: " +
        offenders.map((c) => `${c.campaign} ${ratio(c.cashRoas)} (spent ${usd(c.spend)})`).join(", ") +
        ".",
    );
  }

  return { alert, threshold, offenders, message: lines.join(" ") };
}
