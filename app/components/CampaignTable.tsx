import { percent, ratio, usd } from "@/lib/format";
import { UNATTRIBUTED } from "@/lib/metrics";
import type { CampaignRow } from "@/lib/types";

function verdict(row: CampaignRow, threshold: number): { label: string; tone: string } {
  if (row.campaign === UNATTRIBUTED) return { label: "No ad spend", tone: "muted" };
  if (row.cashRoas === null) return { label: "No spend found", tone: "muted" };
  if (row.cashRoas < 1) return { label: "Losing money", tone: "bad" };
  if (row.cashRoas < threshold) return { label: "Below target", tone: "warn" };
  return { label: "On target", tone: "ok" };
}

export function CampaignTable({ rows, threshold }: { rows: CampaignRow[]; threshold: number }) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th>Campaign</th>
            <th>Spend</th>
            <th>Orders</th>
            <th>Revenue</th>
            <th>Cash</th>
            <th>ROAS</th>
            <th>Cash ROAS</th>
            <th>Cost per order</th>
            <th>Refund rate</th>
            <th className="l">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const v = verdict(r, threshold);
            return (
              <tr key={r.campaign}>
                <td className="name">
                  {r.campaign} <span className="platform">{r.platform === "n/a" ? "" : r.platform}</span>
                </td>
                <td>{usd(r.spend)}</td>
                <td>{r.orders}</td>
                <td>{usd(r.revenue)}</td>
                <td>{usd(r.cash)}</td>
                <td>{ratio(r.roas)}</td>
                <td>
                  <strong>{ratio(r.cashRoas)}</strong>
                </td>
                <td>{r.cpa === null ? "n/a" : usd(r.cpa)}</td>
                <td>{percent(r.refundRate)}</td>
                <td className="l">
                  <span className={`chip ${v.tone}`}>{v.label}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
