interface KpiProps {
  label: string;
  value: string;
  current: number | null;
  previous: number | null;
  // "up" means a rise is good news, "neutral" means do not color it (ad spend).
  goodWhen: "up" | "neutral";
  note?: string;
}

function change(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null || previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

export function Kpi({ label, value, current, previous, goodWhen, note }: KpiProps) {
  const delta = change(current, previous);
  let tone = "flat";
  if (delta !== null && goodWhen === "up" && Math.abs(delta) >= 0.5) {
    tone = delta > 0 ? "good" : "bad";
  }
  const arrow = delta === null ? "" : delta > 0 ? "▲ " : delta < 0 ? "▼ " : "";

  return (
    <div className="card kpi">
      <p className="label">{label}</p>
      <p className="value">{value}</p>
      <p className="note">
        {delta === null ? (
          "No earlier period to compare"
        ) : (
          <>
            <span className={`delta ${tone}`}>
              {arrow}
              {Math.abs(delta).toFixed(1)}%
            </span>{" "}
            vs previous period
          </>
        )}
      </p>
      {note ? <p className="note">{note}</p> : null}
    </div>
  );
}
