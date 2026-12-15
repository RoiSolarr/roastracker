import Link from "next/link";

export const RANGES = [7, 14, 30, 90] as const;

export function RangeTabs({ active }: { active: number }) {
  return (
    <nav className="tabs" aria-label="Date range">
      {RANGES.map((d) => (
        <Link
          key={d}
          href={`/?range=${d}`}
          aria-current={d === active ? "page" : undefined}
        >
          {d} days
        </Link>
      ))}
    </nav>
  );
}
