"use client";
import { useEffect, useRef, useState } from "react";
import { Big, Choice, Panel } from "./ui";
import { Stepper } from "../playground/inspector";
import { useOnScreen } from "@/lib/use-sim";
import { RAFT_DELAY, newRaft, raftStep, rng } from "@/lib/algos";

export function QuorumLab() {
  const [n, setN] = useState(3);
  const [w, setW] = useState(2);
  const [r, setR] = useState(2);
  const [vals, setVals] = useState([1, 1, 1, 1, 1]);
  const [up, setUp] = useState([true, true, true, true, true]);
  const [latest, setLatest] = useState(1);
  const [seed, setSeed] = useState(1);
  const [read, setRead] = useState<number[]>([]);
  const [msg, setMsg] = useState("Write a new version, then read it back.");
  const strong = r + w > n;
  const live = Array.from({ length: n }, (_, i) => i).filter((i) => up[i]);
  const pick = (k: number) => {
    const rand = rng(seed * 97);
    setSeed(seed + 1);
    return [...live].map((i) => [rand(), i]).sort((a, b) => a[0] - b[0]).slice(0, k).map((x) => x[1]);
  };
  const write = () => {
    setRead([]);
    if (live.length < w) return setMsg(`The write fails. It needs ${w} copies and only ${live.length} are up.`);
    const to = pick(w), v = latest + 1;
    setVals(vals.map((x, i) => (to.includes(i) ? v : x)));
    setLatest(v);
    setMsg(`Version ${v} is on ${w} of ${n} copies, so the write succeeds. The rest will catch up later.`);
  };
  const doRead = () => {
    if (live.length < r) { setRead([]); return setMsg(`The read fails. It needs ${r} copies and only ${live.length} are up.`); }
    const from = pick(r), best = Math.max(...from.map((i) => vals[i]));
    setRead(from);
    setMsg(best === latest ? `The read asked ${r} and got version ${best}, which is the latest.` : `Stale read. The copies it asked only had version ${best}, but version ${latest} exists.`);
  };
  const setCount = (v: number) => { setN(v); setW(Math.min(w, v)); setR(Math.min(r, v)); setRead([]); setVals(vals.map(() => latest)); };
  return (
    <Panel
      stage={
        <>
          <Big note={strong ? `${r} + ${w} is more than ${n}, so every read overlaps the latest write in at least one copy.` : `${r} + ${w} is not more than ${n}, so a read can miss the latest write entirely.`}>{strong ? "Always fresh" : "Can be stale"}</Big>
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
            {Array.from({ length: n }, (_, i) => (
              <button key={i} aria-pressed={!up[i]} onClick={() => setUp(up.map((u, j) => (j === i ? !u : u)))}
                className={`num rounded-lg p-3 text-left ${up[i] ? "bg-raised" : "hatch bg-sunk"} ${read.includes(i) ? "outline-3 outline-load" : ""}`}>
                <span className="block text-sm text-mute">Copy {i + 1}</span>
                <span className={`block text-2xl font-semibold ${vals[i] < latest ? "text-mute" : ""}`}>v{vals[i]}</span>
                <span className="block text-sm">{!up[i] ? "Down" : vals[i] < latest ? "Behind" : "Current"}</span>
              </button>
            ))}
          </div>
          <p className="mt-4 min-h-12" aria-live="polite">{msg}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className="btn btn-main" onClick={write}>Write a new version</button>
            <button className="btn btn-soft" onClick={doRead}>Read</button>
            <button className="btn btn-soft" onClick={() => { setVals(vals.map((v, i) => (up[i] ? latest : v))); setRead([]); setMsg("Background repair brought every running copy up to date."); }}>Let copies catch up</button>
          </div>
        </>
      }
      controls={
        <>
          <Stepper label="Copies (N)" value={n} min={1} max={5} onChange={setCount} />
          <Stepper label="Write to (W)" value={w} min={1} max={n} onChange={setW} />
          <Stepper label="Read from (R)" value={r} min={1} max={n} onChange={setR} />
          <p className="text-[15px] text-mute">Select a copy to take it down. Then try W = 1 and R = 1: fast and hard to break, until you read the wrong copy.</p>
        </>
      }
    />
  );
}

const SPOT = Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * 2 * Math.PI - Math.PI / 2; return { x: +(200 + Math.cos(a) * 125).toFixed(1), y: +(165 + Math.sin(a) * 118).toFixed(1) }; });
export function RaftLab() {
  const [s, setS] = useState(() => { let r = newRaft(); for (let i = 0; i < 120; i++) r = raftStep(r); return r; });
  const [running, setRunning] = useState(true);
  const [pace, setPace] = useState<"slow" | "normal">("normal");
  const box = useRef<HTMLDivElement>(null);
  const on = useOnScreen(box);
  useEffect(() => {
    if (!running || !on) return;
    const id = setInterval(() => setS(raftStep), pace === "slow" ? 160 : 60);
    return () => clearInterval(id);
  }, [running, on, pace]);
  const leaders = s.nodes.filter((n) => n.up && n.role === "leader").sort((a, b) => b.term - a.term);
  const lead = leaders[0];
  const flip = (id: number) => setS((p) => ({ ...p, nodes: p.nodes.map((n) => (n.id === id ? { ...n, up: !n.up, role: "follower", timer: 0, votes: [] } : n)) }));
  return (
    <div ref={box}>
      <Panel
        stage={
          <>
            <Big note={leaders.length > 1 ? `The cut-off node still thinks it leads term ${leaders[1].term}, but it can't commit anything.` : lead ? `leads term ${lead.term}` : "Too few nodes can talk to each other, or an election is under way."}>{lead ? `Node ${lead.id + 1}` : "No leader"}</Big>
            <svg viewBox="0 0 400 335" className="mx-auto h-auto w-full max-w-lg" role="group" aria-label="Five-node cluster">
              {s.cut && <path d="M95 20L305 300" stroke="var(--fail)" strokeWidth="2" strokeDasharray="7 6" />}
              {s.msgs.map((m, i) => {
                const a = SPOT[m.from], b = SPOT[m.to], p = 1 - (m.at - s.t) / RAFT_DELAY;
                return <circle key={i} cx={a.x + (b.x - a.x) * p} cy={a.y + (b.y - a.y) * p} r={m.kind === "beat" ? 4 : 6} fill={m.kind === "beat" ? "var(--mute)" : "var(--load)"} />;
              })}
              {s.nodes.map((n) => {
                const p = SPOT[n.id], C = 2 * Math.PI * 37;
                return (
                  <g key={n.id} transform={`translate(${p.x} ${p.y})`} role="button" tabIndex={0} aria-label={`Node ${n.id + 1}, ${n.up ? n.role : "down"}. Activate to ${n.up ? "take it down" : "bring it back"}.`} style={{ cursor: "pointer" }}
                    onClick={() => flip(n.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(n.id); } }}>
                    <circle r="32" fill={!n.up ? "var(--sunk)" : n.role === "leader" ? "var(--inv)" : "var(--raised)"} stroke="var(--line)" />
                    {n.up && n.role !== "leader" && <circle r="37" fill="none" stroke={n.role === "candidate" ? "var(--load)" : "var(--mute)"} strokeWidth="4" transform="rotate(-90)" strokeDasharray={`${(Math.max(0, 1 - n.timer / n.timeout) * C).toFixed(1)} ${C.toFixed(1)}`} />}
                    <text textAnchor="middle" y="-3" fontSize="15" fontWeight="600" fill={n.up && n.role === "leader" ? "var(--inv-ink)" : "var(--ink)"}>{n.id + 1}</text>
                    <text textAnchor="middle" y="14" fontSize="11.5" fill={n.up && n.role === "leader" ? "var(--inv-ink)" : "var(--mute)"}>{!n.up ? "down" : `${n.role === "candidate" ? "asking" : n.role}`}</text>
                    <text textAnchor="middle" y="55" fontSize="12" fill="var(--mute)" className="num">{`log ${n.log}, saved ${n.commit}`}</text>
                  </g>
                );
              })}
            </svg>
          </>
        }
        controls={
          <>
            <div className="grid gap-2">
              <button className="btn btn-main" disabled={!lead} onClick={() => lead && flip(lead.id)}>Take down the leader</button>
              <button className="btn btn-soft" disabled={!lead} onClick={() => setS((p) => ({ ...p, nodes: p.nodes.map((n) => (n.id === lead?.id ? { ...n, log: n.log + 1 } : n)) }))}>Send the leader a write</button>
              <button className="btn btn-soft" onClick={() => setS((p) => ({ ...p, cut: !p.cut }))}>{s.cut ? "Reconnect the network" : "Cut off nodes 1 and 2"}</button>
              <button className="btn btn-soft" onClick={() => setRunning(!running)}>{running ? "Pause" : "Resume"}</button>
            </div>
            <Choice label="Speed" value={pace} options={[["slow", "Slow"], ["normal", "Normal"]]} onChange={setPace} />
            <div><h3 className="mb-1 text-base">What just happened</h3><ul className="space-y-1.5 text-[15px]">{s.events.map((e, i) => <li key={`${e}-${i}`} className={i ? "text-mute" : ""}>{e}</li>)}</ul></div>
            <p className="text-sm text-mute">Rings are countdowns. A node whose ring runs out asks for votes. Orange dots are votes, grey dots are heartbeats. Entries are simplified to a count.</p>
          </>
        }
      />
    </div>
  );
}
