import { SHEETS } from "@/lib/cheats";

/** Bars on a log scale: each gridline is ten times the one before. */
export function LatencyBars() {
  const s = SHEETS.find((x) => x.id === "latency")!;
  const max = Math.log10(1e9);
  return (
    <div role="table" aria-label="Latency by operation">
      {s.rows.map(([op, time, human], i) => (
        <div role="row" key={op} className="num grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 border-b border-line py-2.5 sm:grid-cols-[17rem_minmax(0,1fr)_5rem_7rem]">
          <span role="cell">{op}</span>
          <span role="cell" aria-hidden className="order-3 col-span-2 mt-1.5 h-3 sm:order-none sm:col-span-1 sm:mt-0" style={{ background: `repeating-linear-gradient(90deg, var(--line) 0 1px, transparent 1px ${100 / max}%)` }}>
            <span className="block h-full rounded-r-sm" style={{ width: `${Math.max(1.2, (Math.log10(s.scale![i]) / max) * 100)}%`, background: s.scale![i] >= 5_000_000 ? "var(--load)" : "var(--ink)" }} />
          </span>
          <span role="cell" className="text-right font-semibold">{time}</span>
          <span role="cell" className="hidden text-right text-mute sm:block">{human}</span>
        </div>
      ))}
    </div>
  );
}
