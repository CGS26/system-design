"use client";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import { Diagram } from "./diagram";
import { useOnScreen, useSim } from "@/lib/use-sim";
import { PRESETS, type PresetId } from "@/lib/sim/presets";
import { compact, fromLog, ms, pct, toLog } from "@/lib/format";
import type { AgentMetrics, Graph } from "@/lib/sim/types";

/** A preset you can overload and break in place. Used in lessons and case studies. */
export function LiveSystem({ preset, caption }: { preset: PresetId; caption?: string }) {
  const base = PRESETS[preset] as { title: string; graph: Graph; traffic: (typeof PRESETS)[PresetId]["traffic"] };
  const lo = base.traffic.rps / 10;
  const hi = base.traffic.rps * 6;
  const [rps, setRps] = useState(base.traffic.rps);
  const [dead, setDead] = useState<string[]>([]);
  const ref = useRef<HTMLElement>(null);
  const on = useOnScreen(ref);
  const id = useId();
  const graph: Graph = { ...base.graph, nodes: base.graph.nodes.map((n) => ({ ...n, dead: dead.includes(n.id) })) };
  const { sim } = useSim(graph, { ...base.traffic, rps }, on);
  const m = sim.metrics;
  const toggle = (n: string) => setDead((d) => (d.includes(n) ? d.filter((x) => x !== n) : [...d, n]));
  const touched = dead.length > 0 || rps !== base.traffic.rps;

  return (
    <figure ref={ref} className="wide my-8 rounded-xl bg-panel p-4 sm:p-6">
      <Diagram graph={graph} sim={sim} onNode={toggle} hint="Activate to take it down or bring it back." />
      <div className="mt-5 grid items-end gap-x-8 gap-y-3 sm:grid-cols-[1fr_auto]">
        <div>
          <label htmlFor={id} className="flex justify-between text-sm">
            <span className="font-medium">Traffic</span>
            <span className="num">{compact(rps)} requests/s</span>
          </label>
          <input id={id} className="scale" type="range" min={0} max={1} step={0.005} value={toLog(rps, lo, hi)}
            aria-valuetext={`${compact(rps)} requests per second`} onChange={(e) => setRps(fromLog(+e.target.value, lo, hi))} />
        </div>
        <Readout p99={m.p99} errors={m.errorRate} throttled={m.throttled} agents={m.agents} />
      </div>
      <figcaption className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-mute">
        <span>{caption ?? "Drag the traffic up, or select a component to take it down."}</span>
        {touched && <button className="link min-h-8" onClick={() => { setDead([]); setRps(base.traffic.rps); }}>Reset</button>}
        <Link className="link" href={`/playground?preset=${preset}`}>Open in playground</Link>
      </figcaption>
    </figure>
  );
}

export function Readout({ p99, errors, throttled = 0, agents }: { p99: number; errors: number; throttled?: number; agents?: AgentMetrics }) {
  return (
    <dl className="num flex flex-wrap gap-x-6 gap-y-2">
      <div className="min-w-20"><dt className="text-sm text-mute">Slowest 1%</dt><dd className="text-xl font-semibold">{p99 ? ms(p99) : "No reply"}</dd></div>
      <div className="min-w-20"><dt className="text-sm text-mute">Errors</dt><dd className={`text-xl font-semibold ${errors > 0.01 ? "text-fail" : ""}`}>{pct(errors)}</dd></div>
      {throttled > 0.001 && <div className="min-w-20"><dt className="text-sm text-mute">Rejected</dt><dd className="text-xl font-semibold">{pct(throttled)}</dd></div>}
      {agents && <div className="min-w-20"><dt className="text-sm text-mute">Tasks correct</dt><dd className={`text-xl font-semibold ${agents.correct < 0.8 ? "text-fail" : ""}`}>{pct(agents.correct)}</dd></div>}
      {agents && <div className="min-w-20"><dt className="text-sm text-mute">Harmful</dt><dd className={`text-xl font-semibold ${agents.harm > 0.01 ? "text-fail" : ""}`}>{pct(agents.harm)}</dd></div>}
    </dl>
  );
}
