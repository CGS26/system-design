"use client";
import { useMemo, useState } from "react";
import { Bar, Big, Choice, Panel } from "./ui";
import { Slider, Stepper } from "../playground/inspector";
import { accesses, bloomBits, bloomRate, buildRing, hash, modOwner, ringOwner, runCache, type Pattern, type Policy } from "@/lib/algos";
import { pct } from "@/lib/format";

const KEYS = Array.from({ length: 2000 }, (_, i) => `user:${i}`);
const TONES = ["var(--ink)", "var(--load)", "color-mix(in oklab, var(--ink) 55%, var(--bg))", "color-mix(in oklab, var(--load) 50%, var(--bg))", "color-mix(in oklab, var(--ink) 30%, var(--bg))", "color-mix(in oklab, var(--load) 60%, var(--ink))", "var(--mute)", "color-mix(in oklab, var(--ink) 75%, var(--load))"];

export function HashingLab() {
  const [mode, setMode] = useState<"ring" | "mod">("ring");
  const [count, setCount] = useState(4);
  const [before, setBefore] = useState(3);
  const [vnodes, setVnodes] = useState(20);
  const { ring, load, moved } = useMemo(() => {
    const names = (n: number) => Array.from({ length: n }, (_, i) => `server ${i + 1}`);
    const now = names(count), was = names(before);
    const ring = buildRing(now, vnodes), old = buildRing(was, vnodes);
    const own = (r: typeof ring, n: string[], k: string) => (mode === "ring" ? ringOwner(r, k) : modOwner(n, k));
    const load = new Map(now.map((n) => [n, 0]));
    let moved = 0;
    for (const k of KEYS) {
      const o = own(ring, now, k);
      load.set(o, load.get(o)! + 1);
      if (o !== own(old, was, k)) moved++;
    }
    return { ring, load, moved: moved / KEYS.length };
  }, [mode, count, before, vnodes]);
  const peak = Math.max(...load.values());
  const C = 2 * Math.PI * 80;
  return (
    <Panel
      stage={
        <>
          <Big note={before === count ? "Change the number of servers to see how much data has to move." : `of the data moved when you went from ${before} to ${count} servers`}>{pct(moved)}</Big>
          <div className="grid items-center gap-7 sm:grid-cols-[200px_minmax(0,1fr)]">
            <svg viewBox="0 0 200 200" className="mx-auto w-full max-w-52" role="img" aria-label={mode === "ring" ? `Hash ring divided between ${count} servers` : `Buckets for ${count} servers`}>
              <g transform="rotate(-90 100 100)">
                {mode === "ring" ? ring.map((p, i) => {
                  const start = i === 0 ? ring[ring.length - 1].at - 2 ** 32 : ring[i - 1].at;
                  const len = ((p.at - start) / 2 ** 32) * C;
                  return <circle key={`${p.node}-${p.at}`} cx="100" cy="100" r="80" fill="none" stroke={TONES[(+p.node.slice(7) - 1) % 8]} strokeWidth="22" strokeDasharray={`${len.toFixed(2)} ${C.toFixed(2)}`} strokeDashoffset={((-start / 2 ** 32) * C).toFixed(2)} />;
                }) : Array.from({ length: count }, (_, i) => (
                  <circle key={i} cx="100" cy="100" r="80" fill="none" stroke={TONES[i]} strokeWidth="22" strokeDasharray={`${(C / count - 3).toFixed(2)} ${C.toFixed(2)}`} strokeDashoffset={((-i * C) / count).toFixed(2)} />
                ))}
              </g>
              <text x="100" y="106" textAnchor="middle" fontSize="17" fontWeight="600" fill="var(--ink)">{mode === "ring" ? "Hash ring" : `hash % ${count}`}</text>
            </svg>
            <div className="space-y-2">{[...load].map(([n, v]) => <Bar key={n} label={n} value={v} max={peak} text={v.toLocaleString("en-US")} />)}<p className="pt-1 text-sm text-mute">Keys held by each server, out of 2,000</p></div>
          </div>
        </>
      }
      controls={
        <>
          <Choice label="Placement" value={mode} options={[["ring", "Hash ring"], ["mod", "Hash % N"]]} onChange={setMode} />
          <Stepper label="Servers" value={count} min={2} max={8} onChange={(v) => { setBefore(count); setCount(v); }} />
          {mode === "ring" && <Slider label="Virtual nodes per server" min={1} max={100} step={1} value={vnodes} text={String(vnodes)} onChange={setVnodes} />}
          <p className="text-[15px] text-mute">Add a server with each method and compare the number. Then set virtual nodes to 1 and see how uneven the bars get.</p>
        </>
      }
    />
  );
}

const PATTERNS: Record<Pattern, string> = {
  popular: "A few items are requested far more than the rest.",
  scan: "Popular items, interrupted by a report that reads rows once and never again.",
  shift: "What's popular changes every so often, like trending posts.",
  loop: "The same 60 items in order, over and over.",
};
export function EvictionLab() {
  const [pattern, setPattern] = useState<Pattern>("popular");
  const [size, setSize] = useState(40);
  const [policy, setPolicy] = useState<Policy>("LRU");
  const [at, setAt] = useState(9);
  const ratios = useMemo(() => {
    const seq = accesses(pattern);
    return (["LRU", "LFU", "FIFO"] as const).map((p) => [p, runCache(p, seq, size).hits / seq.length] as const);
  }, [pattern, size]);
  const best = Math.max(...ratios.map(([, v]) => v));
  const seq = useMemo(() => [1, 2, 3, 1, 4, 1, 5, 2, 1, 6, 3, 1, 7, 2, 1, 4], []);
  const steps = useMemo(() => runCache(policy, seq, 4, seq.length).steps, [policy, seq]);
  const s = steps[at];
  return (
    <Panel
      stage={
        <>
          <Big note={best === 0 ? "Every policy misses every time, because the loop is longer than the cache" : `best hit ratio, from ${ratios.filter(([, v]) => v === best).map(([p]) => p).join(" and ")}`}>{pct(best)}</Big>
          <div className="space-y-2">{ratios.map(([p, v]) => <Bar key={p} label={p} value={v} text={pct(v)} />)}</div>
          <h3 className="mb-2 mt-8 text-lg">Step through {policy} with room for four</h3>
          <div className="flex flex-wrap gap-1">
            {seq.map((k, i) => (
              <button key={i} onClick={() => setAt(i)} aria-label={`Step ${i + 1}, request item ${k}, ${steps[i].hit ? "hit" : "miss"}`} aria-pressed={i === at}
                className={`num size-9 rounded-md text-sm font-medium ${i === at ? "bg-inv text-inv-ink" : i < at ? (steps[i].hit ? "bg-raised" : "hatch bg-raised") : "bg-sunk text-mute"}`}>{k}</button>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-2">
            {Array.from({ length: 4 }, (_, i) => <span key={i} className={`num grid size-14 place-items-center rounded-lg text-xl font-semibold ${s.keys[i] === undefined ? "bg-sunk" : s.keys[i] === seq[at] ? "bg-inv text-inv-ink" : "bg-raised"}`}>{s.keys[i] ?? ""}</span>)}
          </div>
          <p className="mt-3" aria-live="polite">Item {seq[at]} is a {s.hit ? "hit" : "miss"}.{s.evicted !== null && ` ${policy} drops ${s.evicted} to make room, because it ${policy === "LRU" ? "was used longest ago" : policy === "LFU" ? "was used the fewest times" : "arrived first"}.`}</p>
          <div className="mt-3 flex gap-2"><button className="btn btn-soft btn-sm" disabled={at === 0} onClick={() => setAt(at - 1)}>Back</button><button className="btn btn-main btn-sm" disabled={at === seq.length - 1} onClick={() => setAt(at + 1)}>Next request</button></div>
        </>
      }
      controls={
        <>
          <Choice label="Traffic" value={pattern} options={[["popular", "Popular items"], ["scan", "Big scans"], ["shift", "Trends"], ["loop", "Loop"]]} onChange={setPattern} />
          <p className="text-[15px] text-mute">{PATTERNS[pattern]}</p>
          <Slider label="Cache size" min={5} max={100} step={1} value={size} text={`${size} items`} onChange={setSize} />
          <Choice label="Step through" value={policy} options={[["LRU", "LRU"], ["LFU", "LFU"], ["FIFO", "FIFO"]]} onChange={setPolicy} />
        </>
      }
    />
  );
}

export function BloomLab() {
  const [words, setWords] = useState(["cat", "dog", "owl"]);
  const [text, setText] = useState("");
  const [probe, setProbe] = useState("fox");
  const [k, setK] = useState(3);
  const m = 64;
  const set = new Set(words.flatMap((w) => bloomBits(w, m, k)));
  const looked = probe ? bloomBits(probe, m, k) : [];
  const says = looked.length > 0 && looked.every((b) => set.has(b));
  const really = words.includes(probe);
  const add = () => { const w = text.trim().toLowerCase(); if (w && !words.includes(w)) setWords([...words, w]); setText(""); };
  const fill = () => setWords([...words, ...Array.from({ length: 5 }, (_, i) => `word-${hash(`${words.length + i}`) % 9999}`)]);
  return (
    <Panel
      stage={
        <>
          <Big note={!probe ? "Type a word to check" : says && !really ? `A false positive. “${probe}” was never added, but other words set all of its bits.` : says ? `All of its bits are set, and “${probe}” really was added.` : `At least one of its bits is 0, so “${probe}” was never added. This answer is always right.`}>
            {!probe ? "Ready" : says ? "Probably yes" : "Definitely no"}
          </Big>
          <div className="grid grid-cols-8 gap-1 sm:grid-cols-16" role="img" aria-label={`${set.size} of ${m} bits are set`}>
            {Array.from({ length: m }, (_, i) => (
              <span key={i} className={`num grid aspect-square place-items-center rounded text-sm font-medium ${set.has(i) ? "bg-inv text-inv-ink" : "bg-sunk text-mute"} ${looked.includes(i) ? "outline-3 outline-offset-1 outline-load" : ""}`}>{set.has(i) ? 1 : 0}</span>
            ))}
          </div>
          <p className="mt-3 text-sm text-mute">Outlined bits are the ones checked for “{probe}”.</p>
          <div className="mt-6"><Bar label="Expected errors" value={bloomRate(m, k, words.length)} text={pct(bloomRate(m, k, words.length))} tone="load" /></div>
        </>
      }
      controls={
        <>
          <form onSubmit={(e) => { e.preventDefault(); add(); }}>
            <label htmlFor="bloom-add" className="text-[15px]">Add a word</label>
            <div className="mt-1 flex gap-2"><input id="bloom-add" className="field" value={text} maxLength={20} onChange={(e) => setText(e.target.value)} /><button className="btn btn-main">Add</button></div>
          </form>
          <div><label htmlFor="bloom-check" className="text-[15px]">Check a word</label><input id="bloom-check" className="field mt-1" value={probe} maxLength={20} onChange={(e) => setProbe(e.target.value.trim().toLowerCase())} /></div>
          <Stepper label="Hash functions" value={k} min={1} max={8} onChange={setK} />
          <p className="text-[15px] text-mute">Holding {words.length} words: {words.slice(0, 8).join(", ")}{words.length > 8 ? " and more" : ""}.</p>
          <div className="flex gap-2"><button className="btn btn-soft btn-sm" onClick={fill}>Add 5 more</button><button className="btn btn-soft btn-sm" onClick={() => setWords([])}>Empty it</button></div>
        </>
      }
    />
  );
}
