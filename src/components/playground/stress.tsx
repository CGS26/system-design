"use client";
import { useState } from "react";
import { breakEach, ceiling, costs, type Ceiling, type Loss } from "@/lib/sim/analyse";
import { cents, compact, ms, pct, span, usd } from "@/lib/format";
import type { Graph, Metrics, SimState, Traffic } from "@/lib/sim/types";

interface Props {
  graph: Graph; traffic: Traffic; sim: SimState;
  pinned: Metrics | null;
  onPin: (m: Metrics | null) => void;
  onSelect: (id: string) => void;
}

/** Answers the questions a design review asks: how far does it go, what is it afraid of, where does the money go. */
export function Stress({ graph, traffic, sim, pinned, onPin, onSelect }: Props) {
  const [result, setResult] = useState<{ graph: Graph; traffic: Traffic; top: Ceiling; loss: Loss[] } | null>(null);
  const stale = result && (result.graph !== graph || result.traffic !== traffic);
  const bill = costs(graph, sim);
  const total = bill.reduce((a, b) => a + b.cost, 0) || 1;
  const fatal = result?.loss.filter((l) => l.error > 0.01) ?? [];
  const m = sim.metrics;
  return (
    <div className="space-y-8">
      <section>
        <h2 className="text-xl">Stress test</h2>
        <p className="mt-1 text-[15px] text-mute">Raises traffic until the design fails, then takes each part down in turn.</p>
        <button className="btn btn-main mt-3 w-full" onClick={() => setResult({ graph, traffic, top: ceiling(graph, traffic), loss: breakEach(graph, traffic) })}>{result ? "Run it again" : "Run the stress test"}</button>
        {stale && <p className="mt-2 text-sm text-mute">The design or traffic has changed since this ran.</p>}
        {result && (
          <div className={`mt-5 space-y-5 ${stale ? "opacity-60" : ""}`} aria-live="polite">
            <div>
              <p className="num text-3xl font-semibold tracking-tight">{result.top.capped ? "Over 2M" : compact(result.top.rps)}/s</p>
              <p className="text-[15px] text-mute">
                is the most it can serve.{" "}
                {result.top.firstId && <>After that, <button className="link font-medium text-ink" onClick={() => onSelect(result.top.firstId!)}>{result.top.first}</button> gives way first.</>}
              </p>
            </div>
            <div>
              <h3 className="text-base">{fatal.length ? `${fatal.length} of ${result.loss.length} parts would hurt users if lost` : "No single loss hurts users"}</h3>
              <ul className="mt-2">
                {result.loss.map((l) => (
                  <li key={l.id}>
                    <button className="flex min-h-9 w-full items-center justify-between gap-3 border-b border-line text-left text-[15px] hover:bg-raised" onClick={() => onSelect(l.id)}>
                      <span className="truncate">{l.name}</span>
                      <span className={`num shrink-0 ${l.error > 0.01 ? "font-medium text-fail" : l.agents ? "font-medium text-load-ink" : "text-mute"}`}>{l.error > 0.01 ? `${pct(l.error)} errors` : l.agents ? l.agents : l.degraded > 0.01 ? `${pct(l.degraded)} reduced` : "Survives"}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>

      <section>
        <h2 className="text-xl">Compare</h2>
        {pinned ? (
          <>
            <table className="num mt-2 w-full text-[15px]">
              <thead><tr className="text-left text-sm text-mute"><th className="py-1 font-normal"><span className="sr-only">Measure</span></th><th className="py-1 text-right font-normal">Before</th><th className="py-1 text-right font-normal">Now</th></tr></thead>
              <tbody>
                {([["Served", `${compact(pinned.goodput)}/s`, `${compact(m.goodput)}/s`], ["Errors", pct(pinned.errorRate), pct(m.errorRate)], ["Slowest 1%", ms(pinned.p99), ms(m.p99)], ["Cost", usd(pinned.cost), usd(m.cost)],
                  ...(pinned.agents && m.agents ? [["Tasks correct", pct(pinned.agents.correct), pct(m.agents.correct)], ["Tasks harmful", pct(pinned.agents.harm), pct(m.agents.harm)], ["Time for a task", span(pinned.agents.seconds), span(m.agents.seconds)], ["1,000 right answers", cents(pinned.agents.each * 1000), cents(m.agents.each * 1000)]] as const : [])] as const).map(([k, a, b]) => (
                  <tr key={k} className="border-t border-line"><th scope="row" className="py-1.5 text-left font-normal">{k}</th><td className="text-right text-mute">{a}</td><td className="text-right font-medium">{b}</td></tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 flex gap-4 text-sm"><button className="link min-h-8" onClick={() => onPin(m)}>Use current as before</button><button className="link min-h-8" onClick={() => onPin(null)}>Clear</button></p>
          </>
        ) : (
          <>
            <p className="mt-1 text-[15px] text-mute">Remember today&apos;s numbers, change the design, and see what the change bought you.</p>
            <button className="btn btn-soft mt-3 w-full" onClick={() => onPin(m)}>Remember these results</button>
          </>
        )}
      </section>

      {bill.length > 0 && (
        <section>
          <h2 className="text-xl">Where the money goes</h2>
          <ul className="num mt-3 space-y-2">
            {bill.slice(0, 8).map((c) => (
              <li key={c.id} className="text-[15px]">
                <span className="flex justify-between gap-3"><span className="truncate">{c.name}</span><span className="font-medium">{usd(c.cost)}</span></span>
                <span className="mt-1 block h-1.5 rounded-sm bg-sunk"><span className="block h-full rounded-sm bg-ink" style={{ width: `${(c.cost / total) * 100}%` }} /></span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
