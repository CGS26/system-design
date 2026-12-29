"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { Canvas, type Selection } from "./canvas";
import { Inspector, Slider } from "./inspector";
import { Advice } from "./advice";
import { ChallengeBrief, InterviewBrief } from "./brief";
import { FirstTry } from "./first-try";
import { Icon } from "./icons";
import { NodeTools } from "./node-tools";
import { Palette } from "./palette";
import { Library } from "./library";
import { Pop } from "./pop";
import { Save } from "./save";
import { Share } from "./share";
import { NO_DESIGNS, updateSaved, type Saved } from "@/lib/saved";
import { Settings } from "./settings";
import { Stress } from "./stress";
import { Spark } from "./spark";
import { useSim } from "@/lib/use-sim";
import { EMPTY, useStored } from "@/lib/store";
import { diagnose } from "@/lib/sim/diagnose";
import { changesDesign, clean, fromHash, isShared, linkTo, type Design } from "@/lib/sim/codec";
import { CHALLENGES, fixedIds, grade, meantSlow, groupOf, repaired, spikeAt, type Challenge, type Verdict } from "@/lib/sim/challenges";
import { KINDS, edgeProblem, makeNode } from "@/lib/sim/kinds";
import { asChallenge, getInterview } from "@/lib/interviews";
import { NO_SESSION, type Session } from "../interview/session";
import { PRESETS, isPreset } from "@/lib/sim/presets";
import { CONCEPTS } from "@/lib/sim/concepts";
import { PATTERNS, shapeOf } from "@/lib/sim/patterns";
import { regionName, rulesOf, worldOf } from "@/lib/sim/world";
import { tidy } from "@/lib/sim/analyse";
import { addAfter, freeId, freeSpot, smartAdd, type Added } from "@/lib/sim/build";
import { cents, compact, fromLog, ms, pct, span, toLog, usd } from "@/lib/format";
import type { Graph, Kind, Metrics, Pattern, SimNode } from "@/lib/sim/types";

/** Which side panels are folded away on a wide screen. */
const OPEN_PANELS = { left: true, right: true };
const SHORTCUTS = [
  ["Add a part", "A"], ["Open a design", "O"], ["Save", "S"], ["Tidy up", "T"], ["Fit to screen", "F"], ["Zoom", "+ −"], ["Pause or resume", "Space"], ["Repair everything", "R"],
  ["Parts panel", "["], ["Details panel", "]"], ["Both panels", "\\"], ["Fullscreen", "⇧F"], ["Duplicate", "⌘D"], ["Delete", "⌫"], ["Undo", "⌘Z"], ["Redo", "⇧⌘Z"], ["This list", "?"],
] as const;
const LO = 10, HI = 1_000_000;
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
  // Each new address opens a fresh bench. The exception is one the bench moved to itself, by saving or editing,
  // which keeps its undo and clock. The router reports that move a little late, so it is noted in advance.
  const at = q.toString();
  const [open, setOpen] = useState<{ at: string; next: string | null; n: number }>({ at, next: null, n: 0 });
  if (at !== open.at) setOpen({ at, next: null, n: open.n + (at === open.next ? 0 : 1) });
  const stay = (search: string) => { setOpen((o) => ({ ...o, next: search })); window.history.replaceState(null, "", `/playground${search && `?${search}`}`); };
  // Pasting a shared link into an open playground only changes the hash, so the page itself doesn't reload.
  useEffect(() => {
    const onHash = (e: HashChangeEvent) => { if (changesDesign(e.oldURL, e.newURL)) setOpen((o) => ({ ...o, n: o.n + 1 })); };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  return <Bench key={open.n} challenge={challenge} preset={preset} interview={interview?.slug} design={design} onStay={stay} />;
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
  const shared = fromHash(window.location.hash);
  if (shared) return shared;
  if (isPreset(preset)) return PRESETS[preset];
  try {
    const saved = localStorage.getItem("loadbearing:design");
    if (saved) return clean(JSON.parse(saved)) ?? START;
  } catch { /* fall through to the default */ }
  return START;
}

function Bench({ challenge, preset, interview, design, onStay }: { challenge?: Challenge; preset: string; interview?: string; design: string; onStay: (search: string) => void }) {
  const router = useRouter();
  const [session, setSession] = useStored<Session | null>(`interview:${interview ?? "none"}`, NO_SESSION);
  const [tall] = useState(() => window.innerWidth < 640);
  const [first] = useState(() => {
    const d = initial(challenge, preset, interview, design);
    const xs = d.graph.nodes.map((n) => n.x);
    // Saved phone designs are already tall, so only turn wide ones.
    return tall && Math.max(...xs) - Math.min(...xs) > 340 ? { ...d, graph: turn(d.graph) } : d;
  });
  // An edited example keeps its name while it stays open.
  const [example] = useState(preset);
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
    // A shared link or an example still names the original. Once there is a newer copy here, a reload should open that.
    const original = isShared(window.location.hash) || (!savedId && Boolean(preset));
    const keep = () => {
      if (savedId) setDesigns((l) => updateSaved(l, savedId, { graph, traffic }));
      else try { localStorage.setItem("loadbearing:design", JSON.stringify({ graph, traffic })); } catch { return; /* storage blocked */ }
      if (original) onStay(savedId ? `design=${savedId}` : "");
    };
    const id = setTimeout(keep, original ? 0 : 400);
    window.addEventListener("pagehide", keep);
    return () => { clearTimeout(id); window.removeEventListener("pagehide", keep); };
  }, [graph, traffic, challenge, untouched, savedId, setDesigns, preset, onStay]);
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
  const place = (a: Added, say: string) => {
    commit(a.graph);
    setNote(say);
    setFit((f) => f + 1);
  };
  const wiredTo = (a: Added) => {
    const near = [...new Set(a.graph.edges.flatMap((e) => (e.to === a.id ? [e.from] : e.from === a.id ? [e.to] : [])))].map((id) => a.graph.nodes.find((n) => n.id === id)!).map((n) => n.label ?? n.id);
    return near.length ? `Added and connected to ${near.length > 3 ? `${near.length} parts` : near.join(near.length === 2 ? " and " : ", ")}.` : "Added. Drag from another part’s dot to connect it.";
  };
  /** From the list: goes into the selected wire, after the selected part, or wherever it would usually sit. */
  const add = (kind: Kind) => {
    if (selection?.type === "edge") {
      const a = graph.nodes.find((n) => n.id === selection.from)!, b = graph.nodes.find((n) => n.id === selection.to)!;
      const id = freeId(graph, kind), node = makeNode(kind, id, 0, 0);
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
    const a = from && KINDS[from.kind].to.includes(kind) ? addAfter(graph, kind, from.id, null, tall) : smartAdd(graph, kind, tall);
    place(a, wiredTo(a));
  };
  /** From the canvas: after the part whose plus was used, or where it was dropped. */
  const addAt = (kind: Kind, from: string | null, at: { x: number; y: number } | null) => {
    const a = from ? addAfter(graph, kind, from, at, tall) : smartAdd(graph, kind, tall);
    // A dropped part stays where it was put, and nothing else moves.
    const kept = !from && at ? { ...a, graph: { ...a.graph, nodes: [...graph.nodes, { ...a.graph.nodes.find((n) => n.id === a.id)!, ...at }] } } : a;
    place(kept, wiredTo(kept));
    setSelection({ type: "node", id: a.id });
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
    const id = freeId(graph, n.kind);
    const spot = freeSpot(graph, n.x, n.y + 110, tall);
    const copy = { ...n, ...spot, id, label: undefined, dead: false };
    const edges = graph.edges.flatMap((e) => (e.from === n.id ? [{ from: id, to: e.to }] : e.to === n.id ? [{ from: e.from, to: id }] : []));
    commit({ ...graph, nodes: [...graph.nodes, copy], edges: [...graph.edges, ...edges] });
    setSelection({ type: "node", id });
    setFit((f) => f + 1);
  };

  const tidyUp = () => { commit(tidy(graph, tall)); setFit((f) => f + 1); };
  const [panels, setPanels] = useStored("panels", OPEN_PANELS);
  const [full, setFull] = useState(false);
  const fullscreen = (on: boolean) => {
    setFull(on);
    // Fills the window everywhere, and the whole screen where the browser allows it.
    if (on) document.documentElement.requestFullscreen?.().catch(() => {});
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  };
  useEffect(() => {
    const left = () => { if (!document.fullscreenElement) setFull(false); };
    document.addEventListener("fullscreenchange", left);
    return () => { document.removeEventListener("fullscreenchange", left); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
  }, []);
  const press = (id: string) => document.getElementById(id)?.click();
  const keys = useRef<Record<string, () => void>>({});
  useEffect(() => { keys.current = { duplicate: () => { const n = selection?.type === "node" && graph.nodes.find((x) => x.id === selection.id); if (n && n.kind !== "client") duplicate(n); }, tidy: tidyUp,
    t: tidyUp, f: () => setFit((f) => f + 1), o: () => press("open-design"), s: () => press("save-design"), "+": () => press("zoom-in"), "=": () => press("zoom-in"), "-": () => press("zoom-out"),
    a: () => { setPanels((p) => ({ ...p, left: true })); setTimeout(() => document.getElementById("find-part")?.focus(), 30); },
    r: () => press("repair"), " ": () => setRunning((r) => !r), F: () => fullscreen(!full),
    "[": () => setPanels((p) => ({ ...p, left: !p.left })), "]": () => setPanels((p) => ({ ...p, right: !p.right })), "\\": () => setPanels((p) => (p.left || p.right ? { left: false, right: false } : OPEN_PANELS)),
    "?": () => { const m = document.getElementById("more-menu") as HTMLDetailsElement | null; if (m) m.open = !m.open; },
    Escape: () => { if (selection) setSelection(null); else if (full) fullscreen(false); },
  }; });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.("input, textarea, select, dialog")) return;
      const mod = e.metaKey || e.ctrlKey;
      if (e.key === "Backspace" || e.key === "Delete") { e.preventDefault(); remove(); }
      else if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); dispatch({ type: e.shiftKey ? "redo" : "undo" }); }
      else if (mod && e.key.toLowerCase() === "d" && selection?.type === "node") { e.preventDefault(); keys.current.duplicate(); }
      else if (mod || e.altKey || !Object.hasOwn(keys.current, e.key)) return;
      // Space still presses whichever button has the focus.
      else if (e.key === " " && (e.target as HTMLElement).closest?.("button, a, summary, [role=button]")) return;
      else { e.preventDefault(); keys.current[e.key](); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [remove, selection]);

  const check = () => {
    if (!challenge) return;
    const verdict = grade(repaired(graph, challenge), challenge);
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
    // The bad days this design will be marked on, to rehearse first.
    ...(challenge?.drills ?? []).filter((d) => d.ids).map((d): [string, string, () => void, boolean] => [d.name, "One of the days you’ll be tested on.", () => harm((n) => d.ids!.includes(n.id), d.set!, `${d.name}.`), parts.some((n) => d.ids!.includes(n.id))]),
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
  const broken = parts.some((n) => n.dead || ((n.slow ?? 1) > 1 && n.slow !== meantSlow(n.id, challenge)));
  const repair = () => {
    commit(repaired(graph, challenge));
    setNote("Everything is back to normal.");
  };

  const title = mine?.name ?? challenge?.title ?? (isPreset(example) ? PRESETS[example].title : "");
  const node = selection?.type === "node" ? graph.nodes.find((n) => n.id === selection.id) : undefined;
  const findings = diagnose(graph, live, sim);
  const set = challenge ? CHALLENGES.filter((c) => groupOf(c) === groupOf(challenge)) : [], at = challenge ? set.indexOf(challenge) : -1;
  const down = parts.filter((n) => n.dead).length;

  // The first-try guide watches what happens and ticks itself off.
  const [guideShut, setGuideShut] = useStored("first-try", false);
  const [seen, setSeen] = useState<[boolean, boolean, boolean]>([false, false, false]);
  const failing = m.errorRate > 0.01, changed = hist.past.length > 0;
  useEffect(() => {
    if (challenge || guideShut) return;
    const id = setTimeout(() => setSeen(([red, fixed, lost]) => [red || (failing && !down), fixed || (red && changed && !failing && !down), lost || down > 0]), 0);
    return () => clearTimeout(id);
  }, [failing, down, changed, challenge, guideShut]);
  const blank = () => { commit({ ...graph, nodes: graph.nodes.filter((n) => n.kind === "client" || given.includes(n.id)), edges: [] }); setSelection(null); setFit((f) => f + 1); };

  return (
    <div style={{ ["--cols" as string]: `${panels.left ? "208px " : ""}minmax(0,1fr)${panels.right ? " 336px" : ""}` }}
      className={`grid grid-cols-[minmax(0,1fr)] bg-line lg:grid-cols-(--cols) lg:grid-rows-[auto_minmax(0,1fr)] lg:gap-px ${full ? "fixed inset-0 z-50 overflow-y-auto max-lg:content-start lg:overflow-hidden" : "lg:h-[calc(100dvh-61px)]"}`}>
      <header className="relative z-20 flex items-center gap-1 border-b border-line bg-panel px-3 py-1.5 lg:col-span-full lg:border-0">
        <button className="btn btn-quiet btn-sm -ml-1 mr-1 !px-2.5 max-lg:!hidden" aria-pressed={panels.left} aria-label="Parts panel" title="Parts panel  [" onClick={() => keys.current["["]()}><Icon name="left" /></button>
        {!interview && <Library solved={solved} current={savedId} />}
        <p className="ml-2 hidden min-w-0 truncate text-[15px] sm:block"><span className="font-semibold">{title || "Untitled draft"}</span><span className="text-mute">{interview ? ", mock interview" : challenge ? `, ${{ core: "challenge", real: "real system", agents: "agent problem" }[groupOf(challenge)]} ${at + 1} of ${set.length}` : mine ? ", saved as you work" : ""}</span></p>
        <span className="grow" />
        <button className="btn btn-quiet btn-sm !px-2.5" aria-label="Undo" title="Undo" onClick={() => dispatch({ type: "undo" })} disabled={!hist.past.length}><Icon name="undo" /></button>
        <button className="btn btn-quiet btn-sm !px-2.5 max-[379px]:!hidden" aria-label="Redo" title="Redo" onClick={() => dispatch({ type: "redo" })} disabled={!hist.future.length}><Icon name="redo" /></button>
        {!interview && <Save design={{ graph, traffic }} saved={Boolean(mine)} name={title} onSaved={(id) => { if (challenge) setNote("Saved. Find it in Open, under Yours."); else { onStay(`design=${id}`); setNote("Saved. Changes are kept as you work."); } }} />}
        <Share graph={graph} sim={sim} name={title} link={() => location.origin + linkTo({ graph, traffic })} />
        <button className="btn btn-quiet btn-sm !px-2.5" aria-label={full ? "Leave fullscreen" : "Fullscreen"} title={`${full ? "Leave fullscreen" : "Fullscreen"}  ⇧F`} onClick={() => fullscreen(!full)}><Icon name={full ? "shrink" : "expand"} /></button>
        <Pop label={<Icon name="more" />} name="More" id="more-menu" down quiet>
          <ul className="-m-2 text-[15px]">
            {([["Tidy up", tidyUp], ["Start from blank", blank], [fast ? "Normal speed" : "Run 4× faster", () => setFast((f) => !f)]] as const).map(([name, run]) => (
              <li key={name}><button data-close onClick={run} className="flex min-h-10 w-full items-center rounded-lg px-2.5 text-left hover:bg-panel">{name}</button></li>
            ))}
          </ul>
          <div className="mt-4 border-t border-line px-0.5 pt-3 text-sm [@media(pointer:coarse)]:hidden">
            <h2 className="text-sm">Shortcuts</h2>
            <dl className="mt-2 grid grid-cols-[1fr_auto] gap-y-1 text-mute">{SHORTCUTS.map(([what, key]) => <div key={what} className="contents"><dt>{what}</dt><dd><kbd className="font-sans text-ink">{key}</kbd></dd></div>)}</dl>
          </div>
        </Pop>
        <button className="btn btn-quiet btn-sm -mr-1 !px-2.5 max-lg:!hidden" aria-pressed={panels.right} aria-label="Details panel" title="Details panel  ]" onClick={() => keys.current["]"]()}><Icon name="right" /></button>
      </header>

      <aside className={`order-2 bg-panel p-3 lg:order-none lg:overflow-y-auto ${panels.left ? "" : "lg:hidden"}`} aria-label="Parts"><Palette agents={graph.nodes.some((n) => n.kind === "agent")} onAdd={add} /></aside>

      <div className="order-1 flex min-w-0 flex-col lg:order-none lg:min-h-0">
        <section className="relative h-[52vh] min-h-80 bg-bg lg:h-auto lg:min-h-0 lg:grow" aria-label="Design">
          <Canvas graph={graph} sim={sim} selection={selection} onSelect={setSelection} fitKey={fitKey}
            onMoveStart={() => dispatch({ type: "mark" })}
            onMove={(id, x, y) => dispatch({ type: "live", graph: { ...graph, nodes: graph.nodes.map((n) => (n.id === id ? { ...n, x, y } : n)) } })}
            onConnect={connect} onAdd={addAt}
            tools={(n) => (n.kind === "client" ? null : <NodeTools node={n} fixed={given.includes(n.id)} onChange={(p) => patch(n.id, p)} onDuplicate={() => duplicate(n)} onDelete={remove} />)} />
          {!panels.right && <button aria-label="Open the details panel" onClick={() => setPanels((p) => ({ ...p, right: true }))} className="num absolute right-3 top-3 hidden gap-4 rounded-lg bg-raised px-3 py-2 text-sm shadow-[inset_0_0_0_1px_var(--line)] lg:flex"><span>{compact(m.goodput)}/s</span><span className={failing ? "font-semibold text-fail" : ""}>{pct(m.errorRate)} errors</span><span>{m.p99 ? ms(m.p99) : "No reply"}</span><span>{usd(m.cost)}</span>{m.agents && <span>{pct(m.agents.correct)} correct</span>}</button>}
          {broken && <button id="repair" className="btn btn-soft btn-sm absolute left-3 top-3" onClick={repair}>Repair everything</button>}
          <p role="status" className={`pointer-events-none absolute bottom-3 left-3 max-w-[60%] rounded-lg bg-inv px-3 py-2 text-sm text-inv-ink ${note ? "" : "invisible"}`}>{note}</p>
        </section>

        <section className="relative flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line bg-panel px-3 py-2 sm:px-4 xl:flex-nowrap" aria-label="Traffic">
          <button className="btn btn-quiet btn-sm -ml-1 !px-2.5" aria-label={running ? "Pause" : "Resume"} title={running ? "Pause" : "Resume"} onClick={() => setRunning((r) => !r)}><Icon name={running ? "pause" : "play"} /></button>
          <label htmlFor="rps" className="min-w-36 leading-tight"><span className="block text-sm text-mute">{challenge ? (traffic.rps === challenge.traffic.rps ? "Traffic in the test" : `Test uses ${compact(challenge.traffic.rps)}`) : "Traffic"}</span><span className="num text-xl font-semibold">{compact(live.rps)}<span className="text-sm font-normal text-mute"> a second</span></span></label>
          <input id="rps" type="range" className="scale order-last min-w-0 basis-full xl:order-none xl:basis-0 xl:grow" min={0} max={1} step={0.002} value={toLog(traffic.rps, LO, HI)}
            aria-valuetext={`${compact(traffic.rps)} requests per second`} onChange={(e) => setTraffic((t) => ({ ...t, rps: fromLog(+e.target.value, LO, HI) }))} />
          <div className="ml-auto flex gap-1.5">
            {/* Yours to explore. The test always runs at the problem's own traffic. */}
            {challenge && traffic.rps !== challenge.traffic.rps && <button className="btn btn-soft btn-sm" onClick={() => setTraffic(challenge.traffic)}>Reset</button>}
            {!challenge && (
              <Pop label={<><Icon name="waves" size={16} /><span className="max-sm:sr-only">Shape</span></>} name="Shape the traffic" wide>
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
            <Pop label={<><Icon name="bolt" size={16} />Break</>} name="Break something" wide>
              <ul className="-m-1.5">
                {chaos.map(([title, about, run, on]) => (
                  <li key={title}><button data-close disabled={!on} onClick={run} className="block w-full rounded-lg p-2.5 text-left enabled:hover:bg-panel"><span className="block text-[15px] font-medium">{title}</span><span className="block text-sm text-mute">{about}</span></button></li>
                ))}
              </ul>
            </Pop>
          </div>
        </section>
      </div>

      <div className={`order-3 flex min-w-0 flex-col bg-panel lg:order-none lg:min-h-0 ${panels.right ? "" : "lg:hidden"}`}>
        <dl className="num grid shrink-0 grid-cols-2 gap-x-5 gap-y-2.5 border-b border-line px-5 py-4" aria-label="Results">
          <Stat label="Served" value={`${compact(m.goodput)}/s`}><Spark label="Served requests" values={history.map((h) => h.goodput)} /></Stat>
          <Stat label="Errors" value={pct(m.errorRate)} bad={failing}><Spark label="Error rate" values={history.map((h) => h.errorRate)} max={0.1} danger={failing} /></Stat>
          <Stat label="Slowest 1%" value={m.p99 ? ms(m.p99) : "No reply"}><Spark label="Slowest 1%" values={history.map((h) => h.p99)} max={100} /></Stat>
          <Stat label="Cost a month" value={usd(m.cost)}><Spark label="Cost" values={history.map((h) => h.cost)} /></Stat>
          {m.agents && <>
            <Stat label="Tasks correct" value={pct(m.agents.correct)} bad={m.agents.correct < 0.8} />
            <Stat label="Harmful actions" value={pct(m.agents.harm)} bad={m.agents.harm > 0.01} />
            <Stat label="Time for a task" value={span(m.agents.seconds)} />
            <Stat label="1,000 right answers" value={cents(m.agents.each * 1000)} />
          </>}
        </dl>
        <aside className="grow p-5 lg:min-h-0 lg:overflow-y-auto" aria-label="Details">
          {node ? (
            <Inspector key={node.id} node={node} graph={graph} sim={sim} onClose={() => setSelection(null)} onChange={(p) => patch(node.id, p)} onConnect={(to) => connect(node.id, to)} onDuplicate={() => duplicate(node)} onDelete={remove} given={given.includes(node.id)} graded={Boolean(challenge)} onRegions={() => { setSelection(null); setTab("settings"); }} />
          ) : (
            <div className="space-y-6">
              {selection?.type === "edge" && (
                <div className="space-y-3">
                  <h2 className="text-xl">Connection</h2>
                  <p className="num text-[15px] text-mute">{selection.from} to {selection.to}, {compact(sim.flow[`${selection.from}>${selection.to}`] ?? 0)} requests a second. Choose a part from the list to put it here.</p>
                  <button className="btn btn-soft text-fail" onClick={remove}>Delete connection</button>
                </div>
              )}
              {challenge && interview && <InterviewBrief challenge={challenge} interview={interview} session={session} onUse={() => { setSession((s) => s && (s.result ? s : { ...s, graph: graph.edges.length ? graph : s.graph })); router.push(`/interview/${interview}`); }} />}
              {challenge && !interview && <ChallengeBrief challenge={challenge} result={result?.graph === graph ? result.verdict : null} stale={Boolean(result && result.graph !== graph)} onCheck={check}
                onSolution={() => { commit(tall ? turn(challenge.solution) : challenge.solution); setSelection(null); setFit((f) => f + 1); }} />}
              {!challenge && Object.hasOwn(CONCEPTS, preset) && (
                <div><h2 className="text-2xl">{CONCEPTS[preset as keyof typeof CONCEPTS].title}</h2><p className="mt-1.5">{CONCEPTS[preset as keyof typeof CONCEPTS].about}</p></div>
              )}
              {!challenge && !guideShut && !Object.hasOwn(CONCEPTS, preset) && selection === null && <FirstTry done={seen} onClose={() => setGuideShut(true)} />}
              {!interview && <div className="flex gap-1 rounded-lg bg-sunk p-1">
                {([["diagnosis", "Advice"], ["stress", "Stress test"], ["settings", "Settings"]] as const).filter(([k]) => k !== "settings" || !challenge).map(([k, name]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)} className={`min-h-9 grow rounded-md text-[15px] ${tab === k ? "bg-raised font-semibold" : "text-mute hover:text-ink"}`}>{name}</button>)}
              </div>}
              {tab === "stress" && !interview && <Stress graph={graph} traffic={traffic} sim={sim} pinned={pinned} onPin={setPinned} onSelect={(id) => setSelection({ type: "node", id })} />}
              {tab === "settings" && !challenge && <Settings graph={graph} onChange={commit} onNote={setNote} />}
              {tab === "diagnosis" && !interview && <Advice findings={findings} graph={graph} sim={sim} tall={tall} fixable={!challenge} onFix={(g, label) => { commit(g); setNote(`${label}: done. Undo brings it back.`); setFit((f) => f + 1); }} onSelect={(id) => setSelection({ type: "node", id })} />}
              {tab === "settings" && !challenge && <p className="text-sm text-mute">Standard capacities and prices are rounded figures for learning, not vendor quotes. Select a part to use your own.</p>}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function Stat({ label, value, bad, children }: { label: string; value: string; bad?: boolean; children?: ReactNode }) {
  return <div className="min-w-0"><dt className="text-sm text-mute">{label}</dt><dd><span className={`text-xl font-semibold ${bad ? "text-fail" : ""}`}>{value}</span>{children}</dd></div>;
}
