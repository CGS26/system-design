"use client";
import { useMemo, useState } from "react";
import { Bar, Big, Choice, Legend, Panel } from "./ui";
import { Slider, Stepper } from "../playground/inspector";
import { breakerRun, firstByte, slowPage, stampede, waitFactor, type Guard, type Protocol } from "@/lib/algos-more";
import { rng } from "@/lib/algos";
import { ms, pct } from "@/lib/format";

const SPREADS = { "0": "Every job takes the same time.", "1": "Job times vary the way most web requests do.", "4": "Most jobs are quick and a few are huge, like reports mixed in with page views." };
export function QueueingLab() {
  const [busy, setBusy] = useState(0.7);
  const [workers, setWorkers] = useState(1);
  const [spread, setSpread] = useState<keyof typeof SPREADS>("1");
  const JOB = 50;
  const wait = waitFactor(busy, workers, +spread) * JOB;
  const rate = (busy * workers * 1000) / JOB;
  const top = 1000;
  const y = (b: number) => 180 - Math.min(1, (waitFactor(b, workers, +spread) * JOB) / top) * 170;
  const curve = Array.from({ length: 98 }, (_, i) => i).filter((i) => waitFactor(i / 100, workers, +spread) * JOB < top).map((i) => `${(((i + 1) / 100) * 400).toFixed(1)} ${y((i + 1) / 100).toFixed(1)}`).join("L");
  return (
    <Panel
      stage={
        <>
          <Big note={`in line on average, before ${JOB} ms of actual work`}>{ms(wait)}</Big>
          <svg viewBox="0 0 400 184" className="w-full" role="img" aria-label={`Waiting time against how busy the workers are. At ${pct(busy)} busy the wait is ${ms(wait)}.`}>
            <line x1="0" x2="400" y1="180" y2="180" stroke="var(--line)" />
            <path d={`M${curve}`} fill="none" stroke="var(--ink)" strokeWidth="2" />
            <line x1={busy * 400} x2={busy * 400} y1={y(busy)} y2="180" stroke="var(--load)" strokeDasharray="3 3" />
            <circle cx={busy * 400} cy={y(busy)} r="6" fill="var(--load)" />
          </svg>
          <p className="flex justify-between text-sm text-mute"><span>Idle</span><span>Height is the wait, up to 1 second</span><span>100% busy</span></p>
          <dl className="num mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
            <div><dt className="text-sm text-mute">Jobs arriving</dt><dd className="text-xl font-semibold">{rate.toFixed(0)}/s</dd></div>
            <div><dt className="text-sm text-mute">Time in the system</dt><dd className="text-xl font-semibold">{ms(wait + JOB)}</dd></div>
            <div><dt className="text-sm text-mute">Jobs inside right now</dt><dd className="text-xl font-semibold">{((rate * (wait + JOB)) / 1000).toFixed(1)}</dd></div>
          </dl>
          <p className="mt-3 text-[15px] text-mute">The third number is the first two multiplied together. That&apos;s Little&apos;s law, and it holds for any queue.</p>
        </>
      }
      controls={
        <>
          <Slider label="How busy the workers are" min={0.1} max={0.98} value={busy} text={pct(busy)} onChange={setBusy} />
          <Stepper label="Workers sharing one line" value={workers} min={1} max={20} onChange={setWorkers} />
          <Choice label="Job sizes" value={spread} options={[["0", "Identical"], ["1", "Varied"], ["4", "Wild"]]} onChange={setSpread} />
          <p className="text-[15px] text-mute">{SPREADS[spread]}</p>
          <p className="text-[15px] text-mute">Go from 70% to 95% busy and watch the wait. Then add workers: one shared line for ten is far better than ten separate lines.</p>
        </>
      }
    />
  );
}

export function TailLab() {
  const [slow, setSlow] = useState(0.01);
  const [calls, setCalls] = useState(40);
  const [hedge, setHedge] = useState<"no" | "yes">("no");
  const p = slowPage(slow, calls, hedge === "yes");
  const pages = useMemo(() => { const r = rng(8); return Array.from({ length: 200 }, () => r()); }, []);
  return (
    <Panel
      stage={
        <>
          <Big note={`of pages are slow, though only ${pct(slow)} of calls are`}>{pct(p)}</Big>
          <div className="grid grid-cols-[repeat(20,minmax(0,1fr))] gap-1" role="img" aria-label={`Of 200 page views, ${pages.filter((x) => x < p).length} are slow`}>
            {pages.map((x, i) => <span key={i} className="aspect-square rounded-[3px]" style={{ background: x < p ? "var(--load)" : "var(--raised)" }} />)}
          </div>
          <p className="mt-2 text-sm text-mute">200 page views. Orange ones waited for at least one slow call.</p>
          <h3 className="mb-2 mt-7 text-lg">Slow pages, by calls per page</h3>
          <div className="space-y-2">{[1, 10, 40, 100].map((n) => <Bar key={n} label={n === 1 ? "1 call" : `${n} calls`} value={slowPage(slow, n, hedge === "yes")} text={pct(slowPage(slow, n, hedge === "yes"))} tone={n === calls ? "load" : "ink"} />)}</div>
        </>
      }
      controls={
        <>
          <Slider label="Calls behind each page" min={1} max={100} step={1} value={calls} text={String(calls)} onChange={setCalls} />
          <Slider label="Calls that are slow" min={0.001} max={0.05} step={0.001} value={slow} text={pct(slow)} onChange={setSlow} />
          <Choice label="Send a backup call when one drags" value={hedge} options={[["no", "No"], ["yes", "Yes"]]} onChange={setHedge} />
          <p className="text-[15px] text-mute">A page is as slow as its slowest call. A backup sent only to the few that drag costs a little extra traffic and helps a lot, as long as the two copies are slow for unrelated reasons.</p>
        </>
      }
    />
  );
}

const PROTOCOLS: [Protocol, string][] = [["tls12", "TCP, TLS 1.2"], ["tls13", "TCP, TLS 1.3"], ["quic", "HTTP/3"], ["resumed", "HTTP/3, 0-RTT"], ["warm", "Kept open"]];
export function HandshakeLab() {
  const [rtt, setRtt] = useState(150);
  const [edge, setEdge] = useState<"no" | "yes">("no");
  const rows = PROTOCOLS.map(([p, name]) => { const f = firstByte(p, rtt, edge === "yes" ? Math.min(10, rtt) : null); return { p, name, ...f, total: f.open + f.secure + f.ask }; });
  const top = rows[0].total;
  return (
    <Panel
      stage={
        <>
          <Big note="before the first byte arrives on a brand new TLS 1.3 connection, with no time spent on the server at all">{ms(rows[1].total)}</Big>
          <ul className="space-y-4">
            {rows.map((r) => (
              <li key={r.p}>
                <span className="flex justify-between text-[15px]"><span>{r.name}</span><span className="num font-medium">{ms(r.total)}</span></span>
                <span className="mt-1 flex h-6 gap-0.5" role="img" aria-label={`${r.name}: ${ms(r.open)} to connect, ${ms(r.secure)} to encrypt, ${ms(r.ask)} for the request`}>
                  {([["open", "var(--mute)"], ["secure", "var(--load)"], ["ask", "var(--ink)"]] as const).map(([k, c]) => r[k] > 0 && <span key={k} className="rounded-sm" style={{ width: `${(r[k] / top) * 100}%`, background: c }} />)}
                </span>
              </li>
            ))}
          </ul>
          <Legend items={[["Connect", "mute"], ["Agree on encryption", "load"], ["Request and reply", "ink"]]} />
        </>
      }
      controls={
        <>
          <Slider label="Round trip to your server" min={5} max={300} step={5} value={rtt} text={ms(rtt)} onChange={setRtt} />
          <p className="text-[15px] text-mute">{rtt < 20 ? "Same city." : rtt < 60 ? "Same country or a near neighbour." : rtt < 130 ? "Across one ocean." : "The far side of the world, or a weak phone signal."}</p>
          <Choice label="Finish handshakes at an edge server" value={edge} options={[["no", "No"], ["yes", "Yes, 10 ms away"]]} onChange={setEdge} />
          <p className="text-[15px] text-mute">Each colour block is made of whole round trips, so distance multiplies everything. HTTP/3 connects and encrypts in one trip. 0-RTT sends the request straight away to a server you&apos;ve met before, which is only safe for requests that can be repeated.</p>
        </>
      }
    />
  );
}

const GUARDS: Record<Guard, [string, string]> = {
  none: ["Nothing", "Every request that misses rebuilds the value itself, all at once."],
  single: ["One rebuilds", "The first miss takes a lock. The rest wait for its answer."],
  stale: ["Serve stale", "One request rebuilds in the background while everyone else gets the expired value."],
  early: ["Refresh early", "As expiry nears, a random request rebuilds the value before it runs out."],
};
export function StampedeLab() {
  const [guard, setGuard] = useState<Guard>("none");
  const [rps, setRps] = useState(500);
  const [rebuild, setRebuild] = useState(300);
  const all = useMemo(() => (Object.keys(GUARDS) as Guard[]).map((g) => ({ g, ...stampede(g, rps, rebuild) })), [rps, rebuild]);
  const mine = all.find((a) => a.g === guard)!;
  const bins = Array.from({ length: 120 }, (_, i) => mine.calls.slice(i * 5, i * 5 + 5).reduce((a, b) => a + b, 0));
  const top = Math.max(5, ...bins);
  const most = Math.max(...all.map((a) => a.peak));
  return (
    <Panel
      stage={
        <>
          <Big note={`database ${mine.peak === 1 ? "query" : "queries"} running at once for one popular key`}>{mine.peak.toLocaleString("en-US")}</Big>
          <svg viewBox="0 0 480 120" preserveAspectRatio="none" className="h-36 w-full" role="img" aria-label={`Queries sent over six seconds, ${mine.total} in all`}>
            {[1, 2].map((k) => <line key={k} x1={k * 160} x2={k * 160} y1="0" y2="120" stroke="var(--line)" vectorEffect="non-scaling-stroke" />)}
            {bins.map((v, i) => v > 0 && <rect key={i} x={i * 4} width="3.2" y={118 - Math.max(3, (v / top) * 114)} height={Math.max(3, (v / top) * 114)} fill="var(--load)" />)}
            <line x1="0" x2="480" y1="119" y2="119" stroke="var(--ink)" vectorEffect="non-scaling-stroke" />
          </svg>
          <p className="mt-1 text-sm text-mute">Six seconds. The value expires two seconds after it was last stored. Each bar is queries sent to the database.</p>
          <h3 className="mb-2 mt-7 text-lg">Most queries at once</h3>
          <div className="space-y-2">{all.map((a) => <Bar key={a.g} label={GUARDS[a.g][0]} value={a.peak} max={most} text={String(a.peak)} tone={a.g === guard ? "load" : "ink"} />)}</div>
          <p className="num mt-4 text-[15px]">{mine.waited ? `${mine.waited.toLocaleString("en-US")} requests had to wait for a rebuild.` : "No request had to wait."}</p>
        </>
      }
      controls={
        <>
          <Choice label="Protection" value={guard} options={(Object.keys(GUARDS) as Guard[]).map((g) => [g, GUARDS[g][0]] as const)} onChange={setGuard} />
          <p className="text-[15px] text-mute">{GUARDS[guard][1]}</p>
          <Slider label="Requests for this key" min={50} max={2000} step={50} value={rps} text={`${rps}/s`} onChange={setRps} />
          <Slider label="Time to rebuild it" min={50} max={1000} step={50} value={rebuild} text={ms(rebuild)} onChange={setRebuild} />
          <p className="text-[15px] text-mute">Multiply the two sliders and you have the size of the stampede.</p>
        </>
      }
    />
  );
}

export function BreakerLab() {
  const [on, setOn] = useState<"yes" | "no">("yes");
  const [threshold, setThreshold] = useState(5);
  const [cool, setCool] = useState(5);
  const [last, setLast] = useState(20);
  const o = { threshold, cool, from: 15, to: 15 + last };
  const run = breakerRun({ ...o, on: on === "yes" }), off = breakerRun({ ...o, on: false }), yes = breakerRun({ ...o, on: true });
  const COLOR = { ok: "var(--ink)", timeout: "var(--fail)", skipped: "var(--load)" };
  return (
    <Panel
      stage={
        <>
          <Big note="that users spent staring at calls that were never going to work">{`${run.timeouts} seconds`}</Big>
          <h3 className="mb-1 text-base">Every call for one minute</h3>
          <svg viewBox="0 0 600 40" preserveAspectRatio="none" className="h-12 w-full rounded" role="img" aria-label={`${run.timeouts} calls timed out and ${run.skipped} were skipped`}>
            {run.calls.map((c, i) => <rect key={i} x={i} width="1.05" height="40" fill={COLOR[c]} />)}
          </svg>
          <h3 className="mb-1 mt-5 text-base">The breaker</h3>
          <svg viewBox="0 0 600 40" preserveAspectRatio="none" className="h-10 w-full rounded bg-raised" role="img" aria-label="Breaker state over the same minute">
            <path d={`M${run.states.map((s, i) => `${i} ${s === "closed" ? 34 : s === "open" ? 6 : 20}`).join("L")}`} fill="none" stroke="var(--ink)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          </svg>
          <p className="mt-1 text-sm text-mute">Low is closed, so calls flow. High is open, so they&apos;re skipped. The dips are single test calls.</p>
          <Legend items={[["Worked", "ink"], ["Timed out after 1 s", "fail"], ["Skipped, answered without it", "load"]]} />
          <h3 className="mb-2 mt-7 text-lg">Calls that timed out</h3>
          <div className="space-y-2"><Bar label="No breaker" value={off.timeouts} max={off.timeouts} text={String(off.timeouts)} tone={on === "no" ? "load" : "ink"} /><Bar label="Breaker" value={yes.timeouts} max={off.timeouts} text={String(yes.timeouts)} tone={on === "yes" ? "load" : "ink"} /></div>
        </>
      }
      controls={
        <>
          <Choice label="Circuit breaker" value={on} options={[["yes", "On"], ["no", "Off"]]} onChange={setOn} />
          <Stepper label="Failures before it opens" value={threshold} min={1} max={20} onChange={setThreshold} />
          <Slider label="Wait before testing again" min={1} max={15} step={1} value={cool} text={`${cool} s`} onChange={setCool} />
          <Slider label="How long the outage lasts" min={5} max={40} step={1} value={last} text={`${last} s`} onChange={setLast} />
          <p className="num text-[15px] text-mute">{run.recovery === null ? "The minute ended before calls resumed." : run.recovery < 0.15 ? "Calls resumed as soon as the service came back." : `Calls resumed ${run.recovery.toFixed(1)} s after the service came back. That's the price of a longer wait.`}</p>
        </>
      }
    />
  );
}
