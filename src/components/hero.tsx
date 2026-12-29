"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { Diagram } from "./diagram";
import { Readout } from "./live-system";
import { useOnScreen, useSim } from "@/lib/use-sim";
import { HERO_GOAL, heroGraph, heroTraffic, type Fix } from "@/lib/sim/hero";
import { diagnose } from "@/lib/sim/diagnose";
import { compact, fromLog, toLog } from "@/lib/format";

const LO = 200, HI = 100_000;
const FIXES: [Fix, string][] = [["servers", "36 more servers"], ["cache", "A cache"], ["cdn", "A CDN"]];

const FULL = heroGraph(["servers", "cache", "cdn"]);

export function Hero() {
  const [rps, setRps] = useState(3_400);
  const [fixes, setFixes] = useState<Fix[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const on = useOnScreen(box);
  const graph = useMemo(() => heroGraph(fixes), [fixes]);
  const traffic = useMemo(() => heroTraffic(rps), [rps]);
  const { sim } = useSim(graph, traffic, on);
  const m = sim.metrics;
  const won = rps >= HERO_GOAL && m.errorRate < 0.01 && m.goodput > 0;
  const top = diagnose(graph, traffic, sim)[0];
  const toggle = (f: Fix) => setFixes((x) => (x.includes(f) ? x.filter((y) => y !== f) : [...x, f]));

  return (
    <div ref={box} className="border-y border-line bg-panel">
      <div className="wrap flex flex-col py-6 sm:py-8">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div aria-live="polite" className="num min-h-15 max-w-xl">
            {won ? (
              <><p className="text-lg font-semibold text-good">It holds at {compact(rps)} a second. You just scaled a system.</p>
                <p className="text-[15px]">Now try it with a budget: <Link className="link" href="/playground?challenge=first-thousand">take the first challenge</Link></p></>
            ) : (
              <><p className={`text-lg font-semibold ${top.level === "fail" ? "text-fail" : top.level === "warn" ? "text-load-ink" : ""}`}>{top.title}</p><p className="text-[15px]">{top.detail}</p></>
            )}
          </div>
          <Readout p99={m.p99} errors={m.errorRate} />
        </div>
        <div className="order-last mt-8 sm:order-none sm:mt-0"><Diagram graph={graph} frame={FULL} sim={sim} /></div>
        <div className="grid sm:mt-6 items-end gap-x-10 gap-y-4 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div>
            <div className="flex items-baseline justify-between gap-4">
              <label htmlFor="hero-traffic" className="font-medium">Drag to add traffic</label>
              <span className="num"><span className="text-3xl font-semibold tracking-tight">{compact(rps)}</span> <span className="text-mute">requests/s</span></span>
            </div>
            <div className="relative">
              <input id="hero-traffic" className="scale [--bg:var(--panel)]" type="range" min={0} max={1} step={0.002} value={toLog(rps, LO, HI)} aria-valuetext={`${compact(rps)} requests per second`} onChange={(e) => setRps(fromLog(+e.target.value, LO, HI))} />
              <span className="num pointer-events-none absolute top-9 whitespace-nowrap -translate-x-1/2 text-sm text-mute" style={{ left: `${toLog(HERO_GOAL, LO, HI) * 100}%` }}>Goal: 50k</span>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2 lg:mt-0" role="group" aria-label="Add to the system">
            {FIXES.map(([f, label]) => (
              <button key={f} aria-pressed={fixes.includes(f)} onClick={() => toggle(f)} className={`btn ${fixes.includes(f) ? "btn-main" : "btn-soft"}`}>
                <span aria-hidden>{fixes.includes(f) ? "✓" : "+"}</span>{label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
