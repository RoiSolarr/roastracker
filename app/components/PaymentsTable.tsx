import { shortDateTime, usd } from "@/lib/format";
import type { Payment, PaymentStatus } from "@/lib/types";

const LABEL: Record<PaymentStatus, { text: string; tone: string }> = {
  succeeded: { text: "Paid", tone: "ok" },
  partially_refunded: { text: "Partly refunded", tone: "warn" },
  refunded: { text: "Refunded", tone: "bad" },
  failed: { text: "Failed", tone: "bad" },
  pending: { text: "Pending", tone: "muted" },
  canceled: { text: "Canceled", tone: "muted" },
};

export function PaymentsTable({ rows }: { rows: Payment[] }) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th>When (UTC)</th>
            <th className="l">Product</th>
            <th className="l">Campaign</th>
            <th>Amount</th>
            <th>Refunded</th>
            <th>Fees</th>
            <th className="l">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => {
            const s = LABEL[p.status];
            return (
              <tr key={p.external_id}>
                <td>{shortDateTime(p.occurred_at)}</td>
                <td className="l">{p.product ?? "n/a"}</td>
                <td className="l">{p.campaign ?? "Unattributed"}</td>
                <td>{usd(p.amount)}</td>
                <td>{p.refunded_amount > 0 ? usd(p.refunded_amount) : "none"}</td>
                <td>{usd(p.fees)}</td>
                <td className="l">
                  <span className={`chip ${s.tone}`}>{s.text}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
