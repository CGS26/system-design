"use client";
import { useMemo, useState } from "react";
import { Bar, Big, Choice, Legend, Panel } from "./ui";
import { Slider } from "../playground/inspector";
import { balance, limit, retryStorm, rng, type Backoff, type Balancer, type Limiter } from "@/lib/algos";
import { pct } from "@/lib/format";

const BALANCERS: readonly (readonly [Balancer, string])[] = [["round-robin", "Round robin"], ["random", "Random"], ["two-choices", "Best of two"], ["least-connections", "Fewest open"]];
export function BalancingLab() {
  const [kind, setKind] = useState<Balancer>("round-robin");
  const [load, setLoad] = useState(0.8);
  const [slow, setSlow] = useState(0.4);
  const all = useMemo(() => BALANCERS.map(([k, name]) => ({ k, name, r: balance(k, { servers: 5, load, slow }) })), [load, slow]);
  const mine = all.find((a) => a.k === kind)!.r;
  const worst = Math.max(...all.map((a) => a.r.p99));
  const top = Math.max(8, ...mine.depth.flat());
  return (
    <Panel
      stage={
        <>
          <Big note={`is how long the slowest 1% wait with ${BALANCERS.find(([k]) => k === kind)![1].toLowerCase()}`}>{mine.p99.toLocaleString("en-US")} ticks</Big>
          <h3 className="mb-2 text-lg">Requests waiting at each server over time</h3>
          <div className="space-y-1.5">
            {mine.served.map((_, s) => (
              <div key={s} className="grid grid-cols-[5.5rem_minmax(0,1fr)_2.5rem] items-end gap-3 text-[15px]">
                <span>{s === 0 && slow < 1 ? "Slow one" : `Server ${s + 1}`}</span>
                <svg viewBox="0 0 100 20" preserveAspectRatio="none" className="h-9 w-full border-b border-line" role="img" aria-label={`Queue at server ${s + 1} ends at ${mine.depth.at(-1)![s]}`}>
                  <path d={`M0 20L${mine.depth.map((d, i) => `${i} ${(20 - (d[s] / top) * 19).toFixed(2)}`).join("L")}L99 20Z`} fill={s === 0 && slow < 1 ? "var(--load)" : "var(--ink)"} />
                </svg>
                <span className="num text-right font-medium">{mine.depth.at(-1)![s]}</span>
              </div>
            ))}
          </div>
          <h3 className="mb-2 mt-7 text-lg">Slowest 1%, compared</h3>
          <div className="space-y-2">{all.map((a) => <Bar key={a.k} label={a.name} value={a.r.p99} max={worst} text={a.r.p99.toLocaleString("en-US")} tone={a.k === kind ? "load" : "ink"} />)}</div>
        </>
      }
      controls={
        <>
          <Choice label="Algorithm" value={kind} options={BALANCERS} onChange={setKind} />
          <Slider label="Load" min={0.3} max={0.95} value={load} text={pct(load)} onChange={setLoad} />
          <Slider label="Speed of the slow server" min={0.1} max={1} step={0.05} value={slow} text={pct(slow)} onChange={setSlow} />
          <p className="text-[15px] text-mute">Round robin gives the slow server an equal share, so its queue never stops growing. Best of two checks only two random servers and gets most of the benefit of checking them all.</p>
        </>
      }
    />
  );
}

type Shape = "steady" | "burst" | "edge";
const LIMITERS: Record<Limiter, [string, string]> = {
  "fixed-window": ["Fixed window", "Counts per calendar second and resets. Cheap, but two bursts either side of a boundary both get through."],
  "sliding-window": ["Sliding window", "Counts the last full second from now. Exact, at the cost of remembering each request."],
  "token-bucket": ["Token bucket", "Tokens refill at a steady rate and can be saved up, so short bursts are allowed."],
  "leaky-bucket": ["Leaky bucket", "Tall lines join a queue instead of going straight through. They leave it at a steady rate, so whatever sits behind sees smooth traffic."],
};
export function LimiterLab() {
  const [shape, setShape] = useState<Shape>("edge");
  const [rate, setRate] = useState(5);
  const [burst, setBurst] = useState(8);
  const times = useMemo(() => {
    const r = rng(4);
    const out: number[] = [];
    if (shape === "steady") for (let t = 0; t < 6; t += 0.05 + r() * 0.12) out.push(t);
    if (shape === "burst") { for (let i = 0; i < 24; i++) out.push(0.5 + r() * 0.35, 3.4 + r() * 0.35); for (let t = 1; t < 6; t += 0.4) out.push(t); }
    if (shape === "edge") for (let i = 0; i < 14; i++) out.push(1.8 + r() * 0.19, 2.01 + r() * 0.19, 4.8 + r() * 0.19, 5.01 + r() * 0.19);
    return out.sort((a, b) => a - b);
  }, [shape]);
  const rows = (Object.keys(LIMITERS) as Limiter[]).map((k) => {
    const ok = limit(k, times, rate, burst);
    const good = times.filter((_, i) => ok[i]);
    const peak = Math.max(0, ...good.map((t) => good.filter((u) => u > t - 1 && u <= t).length));
    // A leaky bucket holds what it admits, so its output never exceeds the rate.
    return { k, ok, count: good.length, peak: k === "leaky-bucket" ? Math.min(rate, peak) : peak };
  });
  return (
    <Panel
      stage={
        <>
          <Big note={`is the most any limiter let through in one second. The limit is ${rate}.`}>{Math.max(...rows.map((r) => r.peak))} requests</Big>
          <div className="space-y-5">
            {rows.map(({ k, ok, count, peak }) => (
              <div key={k}>
                <div className="flex flex-wrap justify-between gap-x-4"><h3 className="text-base">{LIMITERS[k][0]}</h3><span className="num text-sm text-mute">{count} of {times.length} allowed, <span className={peak > rate ? "font-semibold text-load-ink" : ""}>peak {peak}/s</span></span></div>
                <svg viewBox="0 0 600 34" preserveAspectRatio="none" className="my-1 h-9 w-full rounded bg-raised" role="img" aria-label={`${LIMITERS[k][0]} allowed ${count} of ${times.length} requests`}>
                  {[1, 2, 3, 4, 5].map((s) => <line key={s} x1={s * 100} x2={s * 100} y1="0" y2="34" stroke="var(--line)" vectorEffect="non-scaling-stroke" />)}
                  {times.map((t, i) => <line key={i} x1={t * 100} x2={t * 100} y1={ok[i] ? 3 : 24} y2={31} stroke={ok[i] ? "var(--ink)" : "var(--fail)"} strokeWidth="2" vectorEffect="non-scaling-stroke" />)}
                </svg>
                <p className="text-sm text-mute">{LIMITERS[k][1]}</p>
              </div>
            ))}
          </div>
        </>
      }
      controls={
        <>
          <Choice label="Traffic" value={shape} options={[["edge", "Boundary bursts"], ["burst", "Big bursts"], ["steady", "Too fast, steady"]]} onChange={setShape} />
          <Slider label="Limit" min={1} max={12} step={1} value={rate} text={`${rate} a second`} onChange={setRate} />
          <Slider label="Bucket size" min={1} max={20} step={1} value={burst} text={String(burst)} onChange={setBurst} />
          <p className="text-[15px] text-mute">Tall lines got through. Short red ones were rejected. Vertical rules mark each second.</p>
        </>
      }
    />
  );
}

const BACKOFFS: readonly (readonly [Backoff, string])[] = [["none", "At once"], ["fixed", "Every second"], ["exponential", "Exponential"], ["jitter", "With jitter"]];
export function BackoffLab() {
  const [kind, setKind] = useState<Backoff>("exponential");
  const [clients, setClients] = useState(300);
  const cap = 20;
  const all = useMemo(() => BACKOFFS.map(([k, name]) => ({ k, name, r: retryStorm(k, clients, cap) })), [clients]);
  const { r } = all.find((a) => a.k === kind)!;
  const top = Math.max(cap * 2, ...r.tries);
  const most = Math.max(...all.map((a) => a.r.total));
  return (
    <Panel
      stage={
        <>
          <Big note={r.finished >= 0 ? `until all ${clients} clients got an answer` : `${r.recovered} of ${clients} clients got an answer in 10 seconds`}>{r.finished >= 0 ? `${((r.finished + 1) / 10).toFixed(1)} s` : "Never recovers"}</Big>
          <svg viewBox="0 0 400 150" className="h-auto w-full" role="img" aria-label={`Calls per 100 milliseconds. Peak ${top}, server limit ${cap}.`}>
            {r.tries.map((v, i) => { const h = (v / top) * 140, g = (r.ok[i] / top) * 140; return v ? <g key={i}><rect x={i * 4} width="3" y={150 - h} height={h} fill="var(--load)" /><rect x={i * 4} width="3" y={150 - g} height={g} fill="var(--ink)" /></g> : null; })}
            <line x1="0" x2="400" y1={150 - (cap / top) * 140} y2={150 - (cap / top) * 140} stroke="var(--ink)" strokeDasharray="4 3" />
          </svg>
          <Legend items={[["Succeeded", "ink"], ["Failed", "load"]]} />
          <p className="mt-1 text-sm text-mute">Ten seconds of calls. The dashed line is what the server can handle.</p>
          <h3 className="mb-2 mt-7 text-lg">Total calls sent</h3>
          <div className="space-y-2">{all.map((a) => <Bar key={a.k} label={a.name} value={a.r.total} max={most} text={a.r.total.toLocaleString("en-US")} tone={a.k === kind ? "load" : "ink"} />)}</div>
        </>
      }
      controls={
        <>
          <Choice label="Retry" value={kind} options={BACKOFFS} onChange={setKind} />
          <Slider label="Clients that failed together" min={50} max={600} step={10} value={clients} text={String(clients)} onChange={setClients} />
          <p className="text-[15px] text-mute">Exponential backoff alone keeps everyone in step, so they all return together. Adding a random delay spreads them out. That randomness is called jitter.</p>
        </>
      }
    />
  );
}
