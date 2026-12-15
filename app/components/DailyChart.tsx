import { shortDate, usd, usdCompact } from "@/lib/format";
import type { DayPoint } from "@/lib/types";

const W = 920;
const H = 300;
const M = { top: 14, right: 14, bottom: 30, left: 54 };

function niceMax(v: number): number {
  const p = 10 ** Math.floor(Math.log10(v));
  const f = v / p;
  const nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nf * p;
}

export function DailyChart({ data }: { data: DayPoint[] }) {
  const iw = W - M.left - M.right;
  const ih = H - M.top - M.bottom;
  const n = data.length;
  const max = niceMax(Math.max(1, ...data.map((d) => Math.max(d.cash, d.spend))));
  const step = iw / n;
  const barW = Math.max(2, step * 0.62);
  const x = (i: number) => M.left + step * i + step / 2;
  const y = (v: number) => M.top + ih - (v / max) * ih;
  const ticks = [0, 1, 2, 3, 4].map((t) => (max / 4) * t);
  const labelEvery = Math.max(1, Math.ceil(n / 8));

  const line = data.map((d, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(d.spend).toFixed(1)}`).join(" ");

  return (
    <>
      <div className="legend">
        <span>Cash collected per day</span>
        <span className="line">Ad spend per day</span>
      </div>
      <svg
        className="chart"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Daily cash collected as bars and daily ad spend as a line"
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} stroke="#e4e0d3" strokeWidth={1} />
            <text x={M.left - 8} y={y(t) + 4} textAnchor="end">
              {usdCompact(t)}
            </text>
          </g>
        ))}

        {data.map((d, i) => (
          <rect
            key={d.date}
            x={x(i) - barW / 2}
            y={y(d.cash)}
            width={barW}
            height={Math.max(0, M.top + ih - y(d.cash))}
            rx={2}
            fill="#0f6b4f"
          >
            <title>{`${shortDate(d.date)}: cash ${usd(d.cash)}, spend ${usd(d.spend)}`}</title>
          </rect>
        ))}

        <path d={line} fill="none" stroke="#c2620a" strokeWidth={2.5} strokeLinejoin="round" />

        {data.map((d, i) =>
          i % labelEvery === 0 ? (
            <text key={d.date} x={x(i)} y={H - 8} textAnchor="middle">
              {shortDate(d.date)}
            </text>
          ) : null,
        )}
      </svg>
    </>
  );
}
