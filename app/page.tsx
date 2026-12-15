import { buildAlert, getThreshold } from "@/lib/alerts";
import { loadData } from "@/lib/data";
import { percent, ratio, usd } from "@/lib/format";
import { computeMetrics, windows } from "@/lib/metrics";
import { CampaignTable } from "./components/CampaignTable";
import { DailyChart } from "./components/DailyChart";
import { Kpi } from "./components/Kpi";
import { PaymentsTable } from "./components/PaymentsTable";
import { Pipeline } from "./components/Pipeline";
import { RANGES, RangeTabs } from "./components/RangeTabs";

export const dynamic = "force-dynamic";

function parseRange(value: string | undefined): number {
  const n = Number(value);
  return (RANGES as readonly number[]).includes(n) ? n : 30;
}

export default async function Page({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { range } = await searchParams;
  const days = parseRange(range);
  const win = windows(days);
  const threshold = getThreshold();

  let data;
  try {
    data = await loadData(win.prevFrom, win.to);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return (
      <main className="wrap">
        <div className="card error">
          <h2>Could not read from Supabase</h2>
          <code>{message}</code>
          <p className="hint">
            Check that supabase/schema.sql has been run in your project, and that SUPABASE_URL and
            SUPABASE_SERVICE_ROLE_KEY in .env.local are correct. To see the demo without Supabase, remove
            those two values or set DATA_MODE=sample.
          </p>
        </div>
      </main>
    );
  }

  const cur = computeMetrics(data.payments, data.adSpend, win.from, win.to);
  const prev = computeMetrics(data.payments, data.adSpend, win.prevFrom, win.prevTo);
  const t = cur.totals;
  const p = prev.totals;
  const alert = buildAlert(cur, days, threshold);

  const recent = data.payments
    .filter((x) => x.occurred_at.slice(0, 10) >= win.from)
    .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))
    .slice(0, 8);

  const lostToRefundsAndFees = t.revenue - t.cash;
  const lostShare = t.revenue > 0 ? (lostToRefundsAndFees / t.revenue) * 100 : 0;
  const live = data.mode === "live";

  return (
    <main className="wrap">
      <header className="top">
        <div>
          <p className="eyebrow">
            Ad performance
            <span className={`badge ${live ? "live" : ""}`}>{live ? "Live data from Supabase" : "Sample data"}</span>
          </p>
          <h1>ROAS and cash collected</h1>
          <p className="sub">
            {cur.from} to {cur.to} (UTC), compared with the {days} days before.
          </p>
        </div>
        <RangeTabs active={days} />
      </header>

      <section aria-label="Key numbers" style={{ marginTop: 0 }}>
        <div className="kpis">
          <Kpi label="Ad spend" value={usd(t.spend)} current={t.spend} previous={p.spend} goodWhen="neutral" />
          <Kpi
            label="Revenue booked"
            value={usd(t.revenue)}
            current={t.revenue}
            previous={p.revenue}
            goodWhen="up"
            note={`${t.orders} paid orders`}
          />
          <Kpi
            label="Cash collected"
            value={usd(t.cash)}
            current={t.cash}
            previous={p.cash}
            goodWhen="up"
            note="After refunds and fees"
          />
          <Kpi
            label="ROAS"
            value={ratio(t.roas)}
            current={t.roas}
            previous={p.roas}
            goodWhen="up"
            note="Revenue booked / spend"
          />
          <Kpi
            label="Cash ROAS"
            value={ratio(t.cashRoas)}
            current={t.cashRoas}
            previous={p.cashRoas}
            goodWhen="up"
            note={`Target ${threshold.toFixed(2)}x`}
          />
          <Kpi
            label="Net after ads"
            value={usd(t.net)}
            current={t.net}
            previous={p.net}
            goodWhen="up"
            note="Cash collected minus spend"
          />
        </div>

        <div className="card gap">
          <p>
            You booked <strong>{usd(t.revenue)}</strong> in revenue, but only <strong>{usd(t.cash)}</strong> reached
            your account. Refunds took {usd(t.refunds)} and fees took {usd(t.fees)}, so {percent(lostShare)} of
            booked revenue never became cash.
          </p>
          <p className="small">
            {t.failedCount} failed payments worth {usd(t.failedAmount)} are not counted anywhere above.{" "}
            {percent(t.attributedShare)} of booked revenue is tied to a campaign.
          </p>
        </div>
      </section>

      <section className="card" aria-label="Daily trend">
        <h2>Cash collected against ad spend</h2>
        <p className="hint">Bars above the line mean that day earned back more than it cost.</p>
        <DailyChart data={cur.daily} />
      </section>

      <section className="card attention" aria-label="Needs attention">
        <h2>Needs attention</h2>
        {alert.offenders.length === 0 ? (
          <p className="allgood">Every campaign with spend is at or above the {threshold.toFixed(2)}x cash ROAS target.</p>
        ) : (
          <>
            <p className="hint">Campaigns under the {threshold.toFixed(2)}x cash ROAS target in this period.</p>
            <ul>
              {alert.offenders.map((c) => (
                <li key={c.campaign}>
                  <strong>{c.campaign}</strong>: cash ROAS {ratio(c.cashRoas)} on {usd(c.spend)} spend, refund rate{" "}
                  {percent(c.refundRate)}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="card" aria-label="Campaigns">
        <h2>By campaign</h2>
        <p className="hint">
          Cash ROAS is the number to trust. Unattributed sales have no campaign tag, so they are shown but not scored.
        </p>
        <CampaignTable rows={cur.campaigns} threshold={threshold} />
      </section>

      <section className="card" aria-label="Recent payments">
        <h2>Latest payments</h2>
        <p className="hint">The most recent events received from Whop, including refunds and failures.</p>
        <PaymentsTable rows={recent} />
      </section>

      <section aria-label="Pipeline">
        <Pipeline />
      </section>

      <footer className="foot">
        <p>
          <strong>Revenue booked</strong> is the gross amount of every successful payment, even if it was refunded
          later. <strong>Cash collected</strong> is revenue booked minus refunds minus fees. <strong>ROAS</strong> is
          revenue booked divided by ad spend. <strong>Cash ROAS</strong> is cash collected divided by ad spend.
        </p>
        <p>
          Days follow UTC. Payments and spend are matched by the campaign name, so the utm_campaign value sent to
          Whop must equal the campaign name in your ad spend rows.
        </p>
        {live ? null : (
          <p>This is generated sample data for a prototype. No real payments or ad accounts are connected yet.</p>
        )}
      </footer>
    </main>
  );
}
