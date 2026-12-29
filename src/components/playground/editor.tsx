"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useReducer, useState } from "react";
import { Canvas, type Selection } from "./canvas";
import { Inspector, Slider } from "./inspector";
import { Library } from "./library";
import { Pop } from "./pop";
import { Save } from "./save";
import { Share } from "./share";
import { NO_DESIGNS, updateSaved, type Saved } from "@/lib/saved";
import { Settings } from "./settings";
import { Stress } from "./stress";
import { Spark } from "./spark";
import { Glyph } from "../glyph";
import { useSim } from "@/lib/use-sim";
import { EMPTY, useStored } from "@/lib/store";
import { diagnose } from "@/lib/sim/diagnose";
import { clean, decode, encode, type Design } from "@/lib/sim/codec";
import { CHALLENGES, fixedIds, grade, repaired, spikeAt, type Challenge, type Verdict } from "@/lib/sim/challenges";
import { GROUPS, KINDS, PALETTE, edgeProblem, makeNode } from "@/lib/sim/kinds";
import { asChallenge, getInterview } from "@/lib/interviews";
import { NO_SESSION, type Session } from "../interview/session";
import { Clock } from "../interview/clock";
import { PRESETS, isPreset } from "@/lib/sim/presets";
import { CONCEPTS } from "@/lib/sim/concepts";
import { PATTERNS, shapeOf } from "@/lib/sim/patterns";
import { regionName, rulesOf, worldOf } from "@/lib/sim/world";
import { tidy } from "@/lib/sim/analyse";
import { compact, fromLog, ms, pct, toLog, usd } from "@/lib/format";
import type { Graph, Kind, Metrics, Pattern, SimNode } from "@/lib/sim/types";

const LO = 100, HI = 1_000_000;
const START: Design = { graph: PRESETS["load-balanced"].graph, traffic: PRESETS["load-balanced"].traffic };

interface Hist { past: Graph[]; now: Graph; future: Graph[] }
type Act = { type: "commit"; graph: Graph } | { type: "live"; graph: Graph } | { type: "mark" } | { type: "undo" } | { type: "redo" };
function reduce(h: Hist, a: Act): Hist {
  switch (a.type) {
    case "commit": return { past: [...h.past.slice(-60), h.now], now: a.graph, future: [] };
    case "live": return { ...h, now: a.graph };
    case "mark": return { past: [...h.past.slice(-60), h.now], now: h.now, future: [] };
    case "undo": return h.past.length ? { past: h.past.slice(0, -1), now: h.past.at(-1)!, future: [h.now, ...h.future] } : h;
    case "redo": return h.future.length ? { past: [...h.past, h.now], now: h.future[0], future: h.future.slice(1) } : h;
  }
}

/** Remounts when the URL asks for a different design, so state never leaks between them. */
export default function Editor() {
  const q = useSearchParams();
  const interview = getInterview(q.get("interview"));
  const challenge = interview ? asChallenge(interview) : CHALLENGES.find((c) => c.id === q.get("challenge"));
  const preset = q.get("preset") ?? "";
  const design = challenge ? "" : q.get("design") ?? "";
  // Saving gives the open design an address. Keep its key then, so undo and the clock survive.
  const [adopted, setAdopted] = useState({ id: "", key: "" });
  const key = design && adopted.id === design ? adopted.key : challenge?.id ?? (design ? `design:${design}` : preset);
  const adopt = (id: string) => { setAdopted({ id, key }); window.history.replaceState(null, "", `/playground?design=${id}`); };
  return <Bench key={key} challenge={challenge} preset={preset} interview={interview?.slug} design={design} onAdopt={adopt} />;
}

const anyOf = <T,>(xs: T[]): T | undefined => xs[Math.floor(Math.random() * xs.length)];

/** Turns a left-to-right layout into a top-to-bottom one, which suits a phone. */
const turn = (g: Graph): Graph => ({ ...g, nodes: g.nodes.map((n) => ({ ...n, x: Math.round((n.y * 160) / 110), y: Math.round((n.x * 110) / 200) })) });

function initial(challenge: Challenge | undefined, preset: string, interview?: string, design?: string): Design {
  if (interview && challenge) {
    try {
      const mine = clean({ graph: JSON.parse(localStorage.getItem(`loadbearing:interview:${interview}`) ?? "null")?.graph });
      if (mine) return { graph: mine.graph, traffic: challenge.traffic };
    } catch { /* start afresh */ }
  }
  if (challenge) return { graph: challenge.start, traffic: challenge.traffic };
  if (design) {
    try {
      const mine = clean((JSON.parse(localStorage.getItem("loadbearing:designs") ?? "[]") as Saved[]).find((d) => d.id === design));
      if (mine) return mine;
    } catch { /* fall through to the draft */ }
  }
  const shared = window.location.hash.startsWith("#d=") ? decode(window.location.hash.slice(3)) : null;
  if (shared) return shared;
  if (isPreset(preset)) return PRESETS[preset];
  try {
    const saved = localStorage.getItem("loadbearing:design");
    if (saved) return clean(JSON.parse(saved)) ?? START;
  } catch { /* fall through to the default */ }
  return START;
}

function Bench({ challenge, preset, interview, design, onAdopt }: { challenge?: Challenge; preset: string; interview?: string; design: string; onAdopt: (id: string) => void }) {
  const router = useRouter();
  const [session, setSession] = useStored<Session | null>(`interview:${interview ?? "none"}`, NO_SESSION);
  const [tall] = useState(() => window.innerWidth < 640);
  const [first] = useState(() => {
    const d = initial(challenge, preset, interview, design);
    const xs = d.graph.nodes.map((n) => n.x);
    // Saved phone designs are already tall, so only turn wide ones.
    return tall && Math.max(...xs) - Math.min(...xs) > 340 ? { ...d, graph: turn(d.graph) } : d;
  });
  const [hist, dispatch] = useReducer(reduce, { past: [], now: first.graph, future: [] });
  const graph = hist.now;
  const [traffic, setTraffic] = useState(first.traffic);
  const [selection, setSelection] = useState<Selection>(null);
  const [running, setRunning] = useState(true);
  const [spike, setSpike] = useState(false);
  const [fast, setFast] = useState(false);
  const [tab, setTab] = useState<"diagnosis" | "stress" | "settings">("diagnosis");
  const [pinned, setPinned] = useState<Metrics | null>(null);
  const [fitKey, setFit] = useState(0);
  const [note, setNote] = useState("");
  const [result, setResult] = useState<{ verdict: Verdict; graph: Graph } | null>(null);
  const [hint, setHint] = useState(false);
  const [designs, setDesigns] = useStored("designs", NO_DESIGNS);
  const mine = designs.find((d) => d.id === design);
  const [solved, setSolved] = useStored<string[]>("solved", EMPTY);

  const untouched = !hist.past.length && !hist.future.length && traffic === first.traffic;
  const savedId = mine?.id;
  const wave = shapeOf(traffic);
  const { peak, every } = wave;
  const shape = useCallback((t: number) => {
    const w = shapeOf(traffic);
    return (challenge ? spikeAt(t, challenge.spike) : w.at(t, w.peak, w.every)) * (spike ? 5 : 1);
  }, [challenge, traffic, spike]);
  const { sim, history, poke } = useSim(graph, traffic, running, fast ? 4 : 1, shape);
  const factor = shape(sim.t);
  const live = useMemo(() => ({ ...traffic, rps: traffic.rps * factor }), [traffic, factor]);
  const m = sim.metrics;

  useEffect(() => {
    if (!spike) return;
    const id = setTimeout(() => setSpike(false), 8000);
    return () => clearTimeout(id);
  }, [spike]);
  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => setNote(""), 4000);
    return () => clearTimeout(id);
  }, [note]);
  useEffect(() => {
    // Only looking at an example shouldn't replace work in progress.
    if (challenge || untouched) return;
    const keep = () => {
      if (savedId) setDesigns((l) => updateSaved(l, savedId, { graph, traffic }));
      else try { localStorage.setItem("loadbearing:design", JSON.stringify({ graph, traffic })); } catch { /* storage blocked */ }
    };
    const id = setTimeout(keep, 400);
    window.addEventListener("pagehide", keep);
    return () => { clearTimeout(id); window.removeEventListener("pagehide", keep); };
  }, [graph, traffic, challenge, untouched, savedId, setDesigns]);
  useEffect(() => {
    if (!interview || !graph.edges.length) return;
    const id = setTimeout(() => setSession((s) => s && !s.result ? { ...s, graph } : s), 300);
    return () => clearTimeout(id);
  }, [graph, interview, setSession]);

  const commit = useCallback((g: Graph) => dispatch({ type: "commit", graph: g }), []);
  const patch = (id: string, p: Partial<SimNode>) => commit({ ...graph, nodes: graph.nodes.map((n) => (n.id === id ? { ...n, ...p } : n)) });
  const connect = (from: string, to: string) => {
    const why = edgeProblem(graph, from, to);
    if (why) setNote(why);
    else commit({ ...graph, edges: [...graph.edges, { from, to }] });
  };
  const freeId = (kind: Kind) => {
    const stem = { client: "users", service: "app", blob: "files", worker: "workers" }[kind as string] ?? kind;
    let i = 1;
    while (graph.nodes.some((n) => n.id === (i === 1 ? stem : `${stem}-${i}`))) i++;
    return i === 1 ? stem : `${stem}-${i}`;
  };
  const freeSpot = (x: number, y: number) => {
    while (graph.nodes.some((n) => Math.abs(n.x - x) < 155 && Math.abs(n.y - y) < 90)) { if (tall) x += 160; else y += 110; }
    return { x, y };
  };

  /** Adds beside the selection and wires it up when that makes sense. */
  const add = (kind: Kind) => {
    const id = freeId(kind);
    const right = Math.max(...graph.nodes.map((n) => n.x));
    if (selection?.type === "edge") {
      const a = graph.nodes.find((n) => n.id === selection.from)!, b = graph.nodes.find((n) => n.id === selection.to)!;
      const node = makeNode(kind, id, 0, 0);
      const without = { ...graph, nodes: [...graph.nodes, node], edges: graph.edges.filter((e) => e.from !== a.id || e.to !== b.id) };
      if (!edgeProblem(without, a.id, id) && !edgeProblem(without, id, b.id)) {
        // Make room by pushing everything downstream along by one step.
        const nodes = graph.nodes.map((n) => (tall ? (n.y >= b.y && b.y - a.y < 200 ? { ...n, y: n.y + 110 } : n) : n.x >= b.x && b.x - a.x < 360 ? { ...n, x: n.x + 200 } : n));
        const spot = tall ? { x: Math.round((a.x + b.x) / 20) * 10, y: a.y + 110 } : { x: a.x + 200, y: Math.round((a.y + b.y) / 20) * 10 };
        commit({ ...graph, nodes: [...nodes, { ...node, ...spot }], edges: [...without.edges, { from: a.id, to: id }, { from: id, to: b.id }] });
        setSelection({ type: "node", id });
        setFit((f) => f + 1);
        return;
      }
    }
    const from = selection?.type === "node" ? graph.nodes.find((n) => n.id === selection.id) : undefined;
    const bottom = Math.max(...graph.nodes.map((n) => n.y));
    const spot = tall ? freeSpot(from?.x ?? graph.nodes[0].x, from ? from.y + 110 : bottom + 110) : from ? freeSpot(from.x + 200, from.y) : freeSpot(right, graph.nodes[0].y);
    const next: Graph = { ...graph, nodes: [...graph.nodes, makeNode(kind, id, spot.x, spot.y)], edges: graph.edges };
    const joined = Boolean(from && !edgeProblem(next, from.id, id));
    if (from && joined) next.edges = [...next.edges, { from: from.id, to: id }];
    commit(next);
    // Keep the source selected so several parts can be attached in a row.
    if (!joined) setSelection({ type: "node", id });
    setNote(joined ? `Connected to ${from!.label ?? from!.id}.` : "Added. Drag from another component's dot to connect it.");
    setFit((f) => f + 1);
  };
  const remove = useCallback(() => {
    if (!selection) return;
    if (selection.type === "edge") commit({ ...graph, edges: graph.edges.filter((e) => e.from !== selection.from || e.to !== selection.to) });
    else {
      const users = graph.nodes.filter((n) => n.kind === "client");
      if (users.length === 1 && users[0].id === selection.id) return;
      commit({ ...graph, nodes: graph.nodes.filter((n) => n.id !== selection.id), edges: graph.edges.filter((e) => e.from !== selection.id && e.to !== selection.id) });
    }
    setSelection(null);
  }, [selection, graph, commit]);
  const duplicate = (n: SimNode) => {
    const id = freeId(n.kind);
    const spot = freeSpot(n.x, n.y + 110);
    const copy = { ...n, ...spot, id, label: undefined, dead: false };
    const edges = graph.edges.flatMap((e) => (e.from === n.id ? [{ from: id, to: e.to }] : e.to === n.id ? [{ from: e.from, to: id }] : []));
    commit({ ...graph, nodes: [...graph.nodes, copy], edges: [...graph.edges, ...edges] });
    setSelection({ type: "node", id });
    setFit((f) => f + 1);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.("input, textarea, select, dialog")) return;
      const mod = e.metaKey || e.ctrlKey;
      if (e.key === "Backspace" || e.key === "Delete") { e.preventDefault(); remove(); }
      else if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); dispatch({ type: e.shiftKey ? "redo" : "undo" }); }
      else if (e.key === "Escape") setSelection(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [remove]);

  const share = async () => {
    const url = `${location.origin}/playground#d=${encode({ graph, traffic })}`;
    try { await navigator.clipboard.writeText(url); return "Link copied. It contains the whole design."; }
    catch { window.location.hash = `d=${encode({ graph, traffic })}`; return "Copy the link from the address bar."; }
  };
  const check = () => {
    if (!challenge) return;
    const verdict = grade(repaired(graph, given), challenge);
    setResult({ verdict, graph });
    if (verdict.pass && !solved.includes(challenge.id)) setSolved((s) => [...s, challenge.id]);
  };

  const given = challenge ? fixedIds(challenge) : [];
  const parts = graph.nodes.filter((n) => n.kind !== "client");
  const regions = worldOf(graph).regions.map((_, i) => i).filter((i) => parts.some((n) => (n.region ?? 0) === i));
  const harm = (hit: (n: SimNode) => boolean, p: Partial<SimNode>, say: string) => {
    commit({ ...graph, nodes: graph.nodes.map((n) => (n.kind !== "client" && hit(n) ? { ...n, ...p } : n)) });
    setNote(say);
  };
  const stores = (n: SimNode) => ["db", "replica", "nosql"].includes(n.kind);
  const chaos: [string, string, () => void, boolean][] = [
    ["Send a 5× spike", "Eight seconds of sudden interest.", () => setSpike(true), !spike && !challenge],
    ["Take down one part at random", "You find out which when your users do.", () => {
      const up = parts.filter((n) => !n.dead);
      const v = anyOf(up);
      if (v) harm((n) => n.id === v.id, { dead: true }, `${v.label ?? v.id} is down.`);
    }, parts.some((n) => !n.dead)],
    ["Empty every cache", `Like a restart or a bad key change. They refill over ${rulesOf(graph).cacheWarm} seconds.`, () => {
      poke((s) => ({ ...s, nodes: Object.fromEntries(Object.entries(s.nodes).map(([id, st]) => [id, graph.nodes.some((n) => n.id === id && (n.kind === "cache" || n.kind === "cdn")) ? { ...st, warm: 0 } : st])) }));
      setNote("Every cache is empty and refilling.");
    }, parts.some((n) => n.kind === "cache" || n.kind === "cdn")],
    ["Make the databases 5× slower", "A missing index, or a backup at the wrong time.", () => harm(stores, { slow: 5 }, "Databases are running five times slower."), parts.some(stores)],
    ...(regions.length > 1 ? regions.map((r): [string, string, () => void, boolean] => [`Lose region ${regionName(graph, r)}`, "Everything in it goes dark at once.", () => harm((n) => (n.region ?? 0) === r && !["dns", "cdn", "waf", "external"].includes(n.kind), { dead: true }, `Region ${regionName(graph, r)} is gone.`), true]) : []),
  ];
  const broken = parts.some((n) => n.dead || ((n.slow ?? 1) > 1 && !given.includes(n.id)));
  const repair = () => {
    commit(repaired(graph, given));
    setNote("Everything is back to normal.");
  };

  const title = mine?.name ?? challenge?.title ?? (isPreset(preset) ? PRESETS[preset].title : "");
  const node = selection?.type === "node" ? graph.nodes.find((n) => n.id === selection.id) : undefined;
  const findings = diagnose(graph, live, sim);
  const at = challenge ? CHALLENGES.indexOf(challenge) : -1;
  const nextUp = CHALLENGES[at + 1];

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] bg-line lg:h-[calc(100dvh-61px)] lg:grid-cols-[196px_minmax(0,1fr)_330px] lg:grid-rows-[minmax(0,1fr)_auto] lg:gap-px">
      <aside className="order-2 bg-panel p-3 lg:order-none lg:overflow-y-auto" aria-label="Components">
        <h2 className="px-1 pb-2 text-[15px]">Add a component</h2>
        <div className="flex gap-1 overflow-x-auto lg:grid">
          {GROUPS.map((g) => (
            <div key={g} className="flex shrink-0 gap-1 lg:block lg:pb-2" role="group" aria-label={g}>
              <h3 className="hidden px-2.5 pb-0.5 pt-2 text-sm font-normal tracking-normal text-mute lg:block">{g}</h3>
              {PALETTE.filter((k) => KINDS[k].group === g).map((k) => (
                <button key={k} onClick={() => add(k)} title={KINDS[k].about} className="flex min-h-11 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg px-2.5 text-left text-[15px] hover:bg-raised active:bg-sunk lg:min-h-9 lg:w-full">
                  <Glyph kind={k} size={18} />{k === "client" ? "More users" : KINDS[k].name}
                </button>
              ))}
            </div>
          ))}
        </div>
        <p className="mt-3 hidden px-1 text-sm text-mute lg:block">Select a component first and the new one connects to it. Select a wire to insert into it.</p>
      </aside>

      <section className="relative order-1 h-[56vh] min-h-80 bg-bg lg:order-none lg:h-auto" aria-label="Design">
        <Canvas graph={graph} sim={sim} selection={selection} onSelect={setSelection} fitKey={fitKey}
          onMoveStart={() => dispatch({ type: "mark" })}
          onMove={(id, x, y) => dispatch({ type: "live", graph: { ...graph, nodes: graph.nodes.map((n) => (n.id === id ? { ...n, x, y } : n)) } })}
          onConnect={connect} />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {!interview && <Library solved={solved} current={savedId} />}
          {!interview && <Save design={{ graph, traffic }} saved={Boolean(mine)} name={title} onSaved={(id) => { if (challenge) setNote("Saved. Find it in Open a design, under Yours."); else { onAdopt(id); setNote("Saved. Changes are kept as you work."); } }} />}
          <button className="btn btn-soft btn-sm" onClick={() => dispatch({ type: "undo" })} disabled={!hist.past.length}>Undo</button>
          <button className="btn btn-soft btn-sm" onClick={() => dispatch({ type: "redo" })} disabled={!hist.future.length}>Redo</button>
          <button className="btn btn-soft btn-sm" onClick={() => { commit({ ...graph, nodes: graph.nodes.filter((n) => n.kind === "client" || given.includes(n.id)), edges: [] }); setSelection(null); setFit((f) => f + 1); }}>Clear</button>
          <button className="btn btn-soft btn-sm" onClick={() => { commit(tidy(graph, tall)); setFit((f) => f + 1); }}>Tidy</button>
          <Share graph={graph} sim={sim} name={title} onLink={share} />
          {mine && <p className="w-full truncate text-sm"><span className="font-semibold">{mine.name}</span><span className="text-mute">, saved as you work</span></p>}
        </div>
        <p role="status" className={`absolute bottom-4 left-3 max-w-[60%] rounded-lg bg-inv px-3 py-2 text-sm text-inv-ink ${note ? "" : "invisible"}`}>{note}</p>
      </section>

      <aside className="order-4 bg-panel p-5 lg:order-none lg:overflow-y-auto" aria-label="Details">
        {node ? (
          <>
            <button className="link mb-4 min-h-8 text-sm" onClick={() => setSelection(null)}>Back to {interview ? "the interview" : challenge ? "the challenge" : tab === "stress" ? "the stress test" : tab === "settings" ? "settings" : "the diagnosis"}</button>
            <Inspector node={node} graph={graph} sim={sim} onChange={(p) => patch(node.id, p)} onConnect={(to) => connect(node.id, to)} onDuplicate={() => duplicate(node)} onDelete={remove} given={given.includes(node.id)} graded={Boolean(challenge)} onRegions={() => { setSelection(null); setTab("settings"); }} />
          </>
        ) : (
          <div className="space-y-6">
            {selection?.type === "edge" && (
              <div className="space-y-3">
                <h2 className="text-xl">Connection</h2>
                <p className="num text-[15px] text-mute">{selection.from} to {selection.to}, {compact(sim.flow[`${selection.from}>${selection.to}`] ?? 0)} requests/s. Pick a component on the left to insert it here.</p>
                <button className="btn btn-soft text-fail" onClick={remove}>Delete connection</button>
              </div>
            )}
            {challenge && interview && (
              <div className="space-y-4">
                <div className="flex items-baseline justify-between gap-4"><p className="text-sm text-mute">Mock interview</p>{session && !session.result && <Clock endsAt={session.endsAt} className="text-2xl font-semibold" />}</div>
                <h2 className="!mt-1 text-2xl">{challenge.title}</h2>
                <p>{challenge.brief}</p>
                <Goals challenge={{ ...challenge, goal: { ...challenge.goal, survive: undefined } }} result={null} />
                <p className="text-[15px] text-mute">When it’s marked, parts will be taken down one at a time. Try it yourself with “Break something”.</p>
                {session ? <button className="btn btn-main w-full" onClick={() => { setSession((s) => s && (s.result ? s : { ...s, graph: graph.edges.length ? graph : s.graph })); router.push(`/interview/${interview}`); }}>{session.result ? "Back to my result" : "Use this design"}</button>
                  : <Link className="btn btn-main w-full" href={`/interview/${interview}`}>Start the interview</Link>}
              </div>
            )}
            {challenge && !interview && (
              <div className="space-y-4">
                <p className="text-sm text-mute">Challenge {at + 1} of {CHALLENGES.length}, {challenge.level.toLowerCase()}</p>
                <h2 className="!mt-1 text-2xl">{challenge.title}</h2>
                <p>{challenge.brief}</p>
                <Goals challenge={challenge} result={result?.graph === graph ? result.verdict : null} />
                <button className="btn btn-main w-full" onClick={check}>Test my design</button>
                {result && result.graph !== graph && <p className="text-sm text-mute">The design has changed since the last test.</p>}
                {result?.verdict.pass && result.graph === graph && (
                  <p className="font-medium text-good">Solved. {nextUp ? <Link className="link" href={`/playground?challenge=${nextUp.id}`}>Next: {nextUp.title}</Link> : <Link className="link" href="/cases">That was the last one. Try a case study.</Link>}</p>
                )}
                <div className="flex flex-wrap gap-x-4 text-[15px]">
                  <button className="link min-h-9" onClick={() => setHint((h) => !h)} aria-expanded={hint}>{hint ? "Hide hint" : "Show a hint"}</button>
                  <Link className="link flex min-h-9 items-center" href={`/learn/${challenge.lesson}`}>Read the lesson</Link>
                  <button className="link min-h-9" onClick={() => { commit(tall ? turn(challenge.solution) : challenge.solution); setSelection(null); setFit((f) => f + 1); }}>Show one solution</button>
                </div>
                {hint && <p className="rounded-lg bg-raised p-4 text-[15px]">{challenge.hint}</p>}
              </div>
            )}
            {!challenge && Object.hasOwn(CONCEPTS, preset) && (
              <div><h2 className="text-2xl">{CONCEPTS[preset as keyof typeof CONCEPTS].title}</h2><p className="mt-1.5">{CONCEPTS[preset as keyof typeof CONCEPTS].about}</p></div>
            )}
            {!interview && <div className="flex gap-1 rounded-lg bg-sunk p-1">
              {([["diagnosis", "Diagnosis"], ["stress", "Stress test"], ["settings", "Settings"]] as const).filter(([k]) => k !== "settings" || !challenge).map(([k, name]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)} className={`min-h-9 grow rounded-md text-[15px] ${tab === k ? "bg-raised font-semibold" : "text-mute hover:text-ink"}`}>{name}</button>)}
            </div>}
            {tab === "stress" && <Stress graph={graph} traffic={traffic} sim={sim} pinned={pinned} onPin={setPinned} onSelect={(id) => setSelection({ type: "node", id })} />}
            {tab === "settings" && !challenge && <Settings graph={graph} onChange={commit} onNote={setNote} />}
            {tab === "diagnosis" && !interview && <div>
              <h2 className="sr-only">Diagnosis</h2>
              <ul className="space-y-4">
                {findings.slice(0, 4).map((f) => (
                  <li key={f.title.replace(/[\d.,<]+[kMB%]*/g, "#")} className="text-[15px]">
                    <p className={`num font-semibold ${f.level === "fail" ? "text-fail" : f.level === "warn" ? "text-load-ink" : "text-good"}`}>{f.title}</p>
                    <p className="mt-0.5">{f.detail}</p>
                    <p className="flex gap-4 text-sm">
                      {f.node && <button className="link min-h-8" onClick={() => setSelection({ type: "node", id: f.node! })}>Adjust it</button>}
                      {f.lesson && <Link className="link flex min-h-8 items-center" href={`/learn/${f.lesson}`}>{f.level === "good" ? "Read more" : "Why this happens"}</Link>}
                    </p>
                  </li>
                ))}
              </ul>
            </div>}
            {!challenge && <p className="text-sm text-mute">Your design saves in this browser. Standard capacities and prices are rounded figures for learning, not vendor quotes. You can replace them with your own.</p>}
          </div>
        )}
      </aside>

      <section className="relative order-3 bg-bg px-4 py-3 sm:px-5 lg:order-none lg:col-span-3" aria-label="Traffic and results">
        <div className="grid gap-x-8 gap-y-3 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div>
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor="rps" className="text-[15px] font-medium">Traffic</label>
              <span className="num text-2xl font-semibold">{compact(live.rps)}<span className="ml-1.5 text-[15px] font-normal text-mute">requests/s{factor >= 2 ? `, ${Math.round(factor)}× normal` : ""}</span></span>
            </div>
            <input id="rps" type="range" className="scale" min={0} max={1} step={0.002} disabled={Boolean(challenge)} value={toLog(traffic.rps, LO, HI)}
              aria-valuetext={`${compact(traffic.rps)} requests per second`} onChange={(e) => setTraffic((t) => ({ ...t, rps: fromLog(+e.target.value, LO, HI) }))} />
            <div className="num -mt-1 flex justify-between text-[13px] text-mute" aria-hidden><span>100</span><span>1k</span><span>10k</span><span>100k</span><span>1M</span></div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button className="btn btn-main btn-sm" onClick={() => setRunning((r) => !r)}>{running ? "Pause" : "Resume"}</button>
              <button className="btn btn-soft btn-sm" aria-pressed={fast} onClick={() => setFast((f) => !f)}>{fast ? "4× speed" : "1× speed"}</button>
              {!challenge && (
                <Pop label="Shape the traffic" wide>
                    <div className="space-y-3">
                      <fieldset>
                        <legend className="text-[15px]">Over time</legend>
                        <div className="mt-1 grid grid-cols-2 gap-1 rounded-lg bg-sunk p-1">
                          {(Object.keys(PATTERNS) as Pattern[]).map((k) => <button key={k} aria-pressed={k === (traffic.pattern ?? "steady")} onClick={() => setTraffic((t) => ({ ...t, pattern: k, peak: undefined, every: undefined }))} className={`min-h-9 rounded-md text-[15px] ${k === (traffic.pattern ?? "steady") ? "bg-raised font-semibold" : "text-mute hover:text-ink"}`}>{PATTERNS[k].name}</button>)}
                        </div>
                        <p className="mt-1.5 text-sm text-mute">{wave.about(peak, every)}</p>
                      </fieldset>
                      {(traffic.pattern ?? "steady") !== "steady" && (
                        <>
                          <Slider label="Peak" value={peak} min={1.5} max={20} step={0.5} text={`${peak}×`} onChange={(v) => setTraffic((t) => ({ ...t, peak: v }))} />
                          <Slider label="Repeats every" value={every} min={10} max={120} step={2} text={`${every} s`} onChange={(v) => setTraffic((t) => ({ ...t, every: v }))} />
                        </>
                      )}
                      <Slider label="Requests that read" value={traffic.read} text={pct(traffic.read)} onChange={(read) => setTraffic((t) => ({ ...t, read }))} />
                      <Slider label="Reads for static files" value={traffic.static} text={pct(traffic.static)} onChange={(v) => setTraffic((t) => ({ ...t, static: v }))} />
                      <Slider label="Retries on failure" value={traffic.retries} max={5} step={1} text={String(traffic.retries)} onChange={(retries) => setTraffic((t) => ({ ...t, retries }))} />
                      <Slider label="Junk from attackers" value={traffic.attack ? toLog(traffic.attack, 100, 1_000_000) : 0} step={0.02} text={traffic.attack ? `${compact(traffic.attack)}/s` : "None"} onChange={(v) => setTraffic((t) => ({ ...t, attack: v > 0 ? fromLog(v, 100, 1_000_000) : undefined }))} />
                    </div>
                </Pop>
              )}
              <Pop label="Break something" wide>
                  <ul className="-m-1.5">
                    {chaos.map(([title, about, run, on]) => (
                      <li key={title}><button data-close disabled={!on} onClick={run} className="block w-full rounded-lg p-2.5 text-left enabled:hover:bg-panel"><span className="block text-[15px] font-medium">{title}</span><span className="block text-sm text-mute">{about}</span></button></li>
                    ))}
                  </ul>
              </Pop>
              {broken && <button className="btn btn-soft btn-sm" onClick={repair}>Repair everything</button>}
              <span className="num text-sm text-mute">{pct(traffic.read)} reads, {pct(traffic.static)} of them static, {traffic.retries} {traffic.retries === 1 ? "retry" : "retries"}{traffic.attack ? `, ${compact(traffic.attack)}/s junk` : ""}{m.degraded > 0.01 ? `, ${pct(m.degraded)} of answers reduced` : ""}</span>
            </div>
          </div>
          <dl className="num grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
            <Stat label="Served" value={`${compact(m.goodput)}/s`}><Spark label="Served requests" values={history.map((h) => h.goodput)} /></Stat>
            <Stat label="Errors" value={pct(m.errorRate)} bad={m.errorRate > 0.01}><Spark label="Error rate" values={history.map((h) => h.errorRate)} max={0.1} danger={m.errorRate > 0.01} /></Stat>
            <Stat label="Slowest 1%" value={m.p99 ? ms(m.p99) : "No reply"}><Spark label="p99 latency" values={history.map((h) => h.p99)} max={100} /></Stat>
            <Stat label="Cost a month" value={usd(m.cost)}><p className="text-[13px] text-mute">{m.goodput > 1 ? `${usd((m.cost / m.goodput) * 1000)} per 1k requests/s` : "Nothing served"}</p></Stat>
          </dl>
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value, bad, children }: { label: string; value: string; bad?: boolean; children?: React.ReactNode }) {
  return <div><dt className="text-sm text-mute">{label}</dt><dd><span className={`text-xl font-semibold ${bad ? "text-fail" : ""}`}>{value}</span>{children}</dd></div>;
}

function Goals({ challenge, result }: { challenge: Challenge; result: Verdict | null }) {
  const { goal } = challenge;
  if (result)
    return (
      <ul className="space-y-1.5 text-[15px]" aria-live="polite">
        {result.checks.map((c) => (
          <li key={c.label} className="flex justify-between gap-3">
            <span className="flex gap-2"><span aria-hidden className={c.pass ? "text-good" : "text-fail"}>{c.pass ? "✓" : "✕"}</span>{c.label}</span>
            <span className={`num text-right font-medium ${c.pass ? "" : "text-fail"}`}><span className="sr-only">{c.pass ? "Passed: " : "Failed: "}</span>{c.actual}</span>
          </li>
        ))}
      </ul>
    );
  const names: Partial<Record<Kind, string>> = { db: "database", service: "app server group", cache: "cache" };
  return (
    <ul className="num list-disc space-y-1 pl-5 text-[15px] marker:text-mute">
      <li>Errors under {pct(goal.maxError)}</li>
      <li>Slowest 1% under {goal.maxP99} ms</li>
      <li>Up to {usd(goal.maxCost)} a month</li>
      {goal.maxThrottled !== undefined && <li>Reject under {pct(goal.maxThrottled)} of requests</li>}
      {goal.regions && <li>Survive losing any region</li>}
      {goal.survive && <li>Survive losing any {goal.survive.map((k) => names[k]).join(" or ")}</li>}
    </ul>
  );
}
