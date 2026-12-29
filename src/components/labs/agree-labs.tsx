"use client";
import { useMemo, useState } from "react";
import { Bar, Big, Choice, Legend, Panel } from "./ui";
import { Slider, Stepper } from "../playground/inspector";
import {
  EVENTS, allows, bookTrip, compareClocks, deliver, gossip, groupPlan, like, newLikes, syncLikes, windows,
  type AckMode, type Anomaly, type Crash, type Isolation, type Likes, type Trouble,
} from "@/lib/algos-more";
import { pct } from "@/lib/format";

type Line = ["A" | "B", string, boolean?];
interface Story { name: string; setup: string; lines: (bad: boolean) => Line[]; bad: string; good: string }
const STORIES: Record<Anomaly, Story> = {
  dirty: {
    name: "Reading unsaved work", setup: "An account holds $100.",
    lines: (bad) => [["A", "Sets the balance to $500, but hasn't committed."], ["B", `Reads the balance and sees ${bad ? "$500" : "$100"}.`, bad], ["A", "Hits an error and rolls back. The balance was never $500."]],
    bad: "B acted on money that never existed.", good: "B only sees committed data.",
  },
  changing: {
    name: "Changing underfoot", setup: "An account holds $100. B is writing a report that reads it twice.",
    lines: (bad) => [["B", "Reads the balance: $100."], ["A", "Withdraws $40 and commits."], ["B", `Reads the balance again: ${bad ? "$60" : "$100"}.`, bad]],
    bad: "Two parts of the same report disagree.", good: "B keeps seeing the data as it was when it started.",
  },
  lost: {
    name: "Lost update", setup: "10 tickets are left. A and B each sell one, by reading the number and writing back one less.",
    lines: (bad) => [["A", "Reads 10."], ["B", "Reads 10."], ["A", "Writes 9 and commits."], bad ? ["B", "Writes 9 and commits.", true] : ["B", "Tries to write 9. The row changed since it read, so the database stops it and B has to retry."]],
    bad: "Two tickets were sold and the count fell by one.", good: "B retries, reads 9 and writes 8.",
  },
  skew: {
    name: "Write skew", setup: "Two doctors are on call. At least one must stay. Both ask to leave at the same moment.",
    lines: (bad) => [["A", "Counts doctors on call: 2. Safe to leave."], ["B", "Counts doctors on call: 2. Safe to leave."], ["A", "Marks doctor A as off call and commits."], bad ? ["B", "Marks doctor B as off call and commits.", true] : ["B", "Tries to mark doctor B as off call. What it counted is no longer true, so the database makes it retry."]],
    bad: "Nobody is on call. Each write was fine alone, and they touched different rows, so nothing clashed.", good: "B retries, counts one and stays.",
  },
};
const LEVELS: [Isolation, string][] = [["uncommitted", "Read uncommitted"], ["committed", "Read committed"], ["snapshot", "Snapshot"], ["serializable", "Serializable"]];
export function IsolationLab() {
  const [what, setWhat] = useState<Anomaly>("lost");
  const [level, setLevel] = useState<Isolation>("committed");
  const [at, setAt] = useState(9);
  const bad = allows(what, level), story = STORIES[what], lines = story.lines(bad), shown = Math.min(at, lines.length), over = shown === lines.length;
  return (
    <Panel
      stage={
        <>
          <Big note={over ? (bad ? story.bad : story.good) : "Step through to see how it ends."}>{!over ? `Step ${shown} of ${lines.length}` : bad ? "Goes wrong" : "Safe"}</Big>
          <p className="mb-4 font-medium">{story.setup}</p>
          <div className="grid grid-cols-2 gap-x-3 text-sm text-mute"><span>Transaction A</span><span>Transaction B</span></div>
          <ol className="mt-1 space-y-2">
            {lines.map(([who, text, wrong], i) => (
              <li key={i} className={`grid grid-cols-2 gap-x-3 ${i >= shown ? "invisible" : ""}`}>
                <p className={`rounded-lg p-3 text-[15px] ${who === "B" ? "col-start-2" : ""} ${wrong ? "hatch bg-raised font-medium" : "bg-raised"}`}>{text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-4 flex gap-2"><button className="btn btn-soft btn-sm" onClick={() => setAt(1)}>From the start</button><button className="btn btn-main btn-sm" disabled={over} onClick={() => setAt(shown + 1)}>Next step</button></div>
          <div className="tbl mt-7"><table><thead><tr><th>Problem</th>{LEVELS.map(([l, n]) => <th key={l}>{n}</th>)}</tr></thead><tbody>
            {(Object.keys(STORIES) as Anomaly[]).map((a) => <tr key={a}><td className={a === what ? "font-semibold" : ""}>{STORIES[a].name}</td>{LEVELS.map(([l]) => <td key={l} className={allows(a, l) ? "text-fail" : ""}>{allows(a, l) ? "Possible" : "Prevented"}</td>)}</tr>)}
          </tbody></table></div>
        </>
      }
      controls={
        <>
          <Choice label="What could go wrong" value={what} options={(Object.keys(STORIES) as Anomaly[]).map((a) => [a, STORIES[a].name] as const)} onChange={setWhat} />
          <Choice label="Isolation level" value={level} options={LEVELS} onChange={setLevel} />
          <p className="text-[15px] text-mute">Stronger levels prevent more and make you retry more. Many databases start at read committed, where a lost update is still possible unless you lock the row or let the database do the subtraction.</p>
          <p className="text-sm text-mute">Shown as the SQL standard and PostgreSQL&apos;s snapshot level behave. Other databases use the same names for slightly different promises.</p>
        </>
      }
    />
  );
}

export function DeliveryLab() {
  const [mode, setMode] = useState<AckMode>("after");
  const [crash, setCrash] = useState<Crash>("late");
  const { log, charges } = deliver(mode, crash);
  const NAMES: Record<AckMode, string> = { before: "At most once", after: "At least once", keyed: "At least once, with a key" };
  return (
    <Panel
      stage={
        <>
          <Big note={charges === 1 ? "The customer paid exactly once." : charges === 0 ? "The customer got it for free and nobody will notice." : "The customer paid twice and will notice."}><span className={charges === 1 ? "" : "text-fail"}>{`Charged ${charges === 1 ? "once" : charges === 0 ? "never" : "twice"}`}</span></Big>
          <ol className="space-y-2">{log.map((l, i) => <li key={i} className={`grid grid-cols-[1.5rem_minmax(0,1fr)] gap-3 rounded-lg p-3 ${l.bad ? "hatch bg-raised font-medium" : "bg-raised"}`}><span className="num text-mute">{i + 1}</span>{l.text}</li>)}</ol>
          <div className="tbl mt-7"><table><thead><tr><th>Charges made</th><th>No crash</th><th>Crash before the work</th><th>Crash after the work</th></tr></thead><tbody>
            {(Object.keys(NAMES) as AckMode[]).map((m) => <tr key={m}><td className={m === mode ? "font-semibold" : ""}>{NAMES[m]}</td>{(["none", "early", "late"] as const).map((c) => { const n = deliver(m, c).charges; return <td key={c} className={`num ${n === 1 ? "" : "font-medium text-fail"}`}>{n}</td>; })}</tr>)}
          </tbody></table></div>
        </>
      }
      controls={
        <>
          <Choice label="When to confirm the message" value={mode} options={[["before", "Before the work"], ["after", "After the work"], ["keyed", "After, with a key"]]} onChange={setMode} />
          <Choice label="When the worker crashes" value={crash} options={[["none", "Never"], ["early", "Before the work"], ["late", "After the work"]]} onChange={setCrash} />
          <p className="text-[15px] text-mute">No setting of the queue alone gives you exactly once. You get it by allowing repeats and making them harmless: the payment service remembers each key and ignores one it has seen.</p>
        </>
      }
    />
  );
}

export function GroupsLab() {
  const [parts, setParts] = useState(6);
  const [readers, setReaders] = useState(3);
  const [hot, setHot] = useState<"no" | "yes">("no");
  const g = groupPlan(parts, readers, hot === "yes");
  return (
    <Panel
      stage={
        <>
          <Big note={`as fast as one consumer, with ${readers} running${g.idle ? `. ${g.idle} ${g.idle === 1 ? "has" : "have"} nothing to do.` : "."}`}>{g.speedup.toFixed(1)}×</Big>
          <h3 className="mb-2 text-lg">Partitions, and who reads them</h3>
          <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${parts}, minmax(0, 1fr))` }}>
            {g.share.map((s, p) => (
              <div key={p} className="flex h-40 flex-col justify-end rounded-lg bg-raised p-1.5 text-center">
                <div className="rounded-sm" style={{ height: `${s * 120}px`, minHeight: 2, background: s > 0.4 ? "var(--load)" : "var(--ink)" }} />
                <span className="num mt-1.5 text-sm font-medium">P{p + 1}</span><span className="num text-[13px] text-mute">C{g.owner[p] + 1}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-sm text-mute">Bar height is the share of all events in that partition.</p>
          <h3 className="mb-2 mt-6 text-lg">Work for each consumer</h3>
          <div className="space-y-1.5">{g.each.map((v, i) => <Bar key={i} label={`Consumer ${i + 1}`} value={v} text={v ? pct(v) : "Idle"} tone={v > 0.45 ? "load" : "ink"} />)}</div>
        </>
      }
      controls={
        <>
          <Stepper label="Partitions" value={parts} min={1} max={10} onChange={setParts} />
          <Stepper label="Consumers in the group" value={readers} min={1} max={10} onChange={setReaders} />
          <Choice label="One account sends half of everything" value={hot} options={[["no", "No"], ["yes", "Yes"]]} onChange={setHot} />
          <p className="text-[15px] text-mute">Each partition has one reader, which is what keeps its events in order. So partitions set the most consumers you can use. Add more and they wait.</p>
          <p className="text-[15px] text-mute">All events for one account go to the same partition. If one account is huge, no number of consumers will help.</p>
        </>
      }
    />
  );
}

export function WindowsLab() {
  const [size, setSize] = useState(10);
  const [wait, setWait] = useState(0);
  const w = useMemo(() => windows(size, wait), [size, wait]);
  const top = Math.max(...w.real);
  return (
    <Panel
      stage={
        <>
          <Big note={`of ${EVENTS.length} events arrived after their window had closed, so the totals miss them`}>{w.missed}</Big>
          <svg viewBox="0 0 420 240" className="w-full" role="img" aria-label="When each event happened against when it arrived">
            {Array.from({ length: Math.floor(60 / size) + 1 }, (_, i) => <line key={i} x1={20 + i * size * 6.4} x2={20 + i * size * 6.4} y1="8" y2="232" stroke="var(--line)" />)}
            <line x1="20" x2="404" y1="232" y2="40" stroke="var(--mute)" strokeDasharray="4 4" />
            {EVENTS.map((e, i) => <circle key={i} cx={20 + e.made * 6.4} cy={232 - e.seen * 3.2} r={w.late[i] ? 4.5 : 3} fill={w.late[i] ? "var(--fail)" : "var(--ink)"} />)}
          </svg>
          <p className="text-sm text-mute">Across: when it happened, over 60 seconds. Up: when it arrived. Dots on the dashed line arrived at once. The higher above it, the later. Red ones were dropped.</p>
          <h3 className="mb-2 mt-6 text-lg">Counted, out of what really happened</h3>
          <div className="space-y-1.5">{w.real.map((r, i) => <Bar key={i} label={`${i * size} to ${Math.min(60, (i + 1) * size)} s`} value={w.counted[i]} max={top} text={`${w.counted[i]} of ${r}`} tone={w.counted[i] < r ? "load" : "ink"} />)}</div>
        </>
      }
      controls={
        <>
          <Choice label="Window length" value={String(size)} options={[["5", "5 s"], ["10", "10 s"], ["20", "20 s"]]} onChange={(v) => setSize(+v)} />
          <Slider label="Wait for stragglers" min={0} max={20} step={1} value={wait} text={`${wait} s`} onChange={setWait} />
          <p className="text-[15px] text-mute">Wait longer and the totals are right, but every result appears {wait ? `${wait} seconds` : "that much"} later. The point where the system decides nothing older is coming is called the watermark.</p>
          <p className="text-[15px] text-mute">Many systems do both: publish an early total, then correct it when late events turn up.</p>
        </>
      }
    />
  );
}

const PART = { waiting: "Waiting", held: "Locked", done: "Booked", refused: "Refused", undone: "Cancelled" };
export function CommitLab() {
  const [mode, setMode] = useState<"2pc" | "saga">("2pc");
  const [trouble, setTrouble] = useState<Trouble>("crash");
  const [at, setAt] = useState(0);
  const steps = bookTrip(mode, trouble), i = Math.min(at, steps.length - 1), s = steps[i];
  return (
    <Panel
      stage={
        <>
          <Big note="Booking a flight, a hotel and a card payment, held by three separate services.">{`Step ${i + 1} of ${steps.length}`}</Big>
          <div className="grid grid-cols-3 gap-2">
            {["Flight", "Hotel", "Card"].map((n, k) => {
              const p = s.parts[k];
              return <div key={n} className={`rounded-lg p-3 sm:p-4 ${p === "done" ? "bg-inv text-inv-ink" : p === "refused" ? "hatch bg-raised" : "bg-raised"} ${p === "held" ? "outline-2 outline-load" : ""}`}><span className="block text-sm opacity-70">{n}</span><span className="block font-semibold sm:text-xl">{PART[p]}</span></div>;
            })}
          </div>
          <p className={`mt-5 min-h-24 text-lg ${s.bad ? "font-medium" : ""}`} aria-live="polite">{s.text}</p>
          <div className="flex gap-2"><button className="btn btn-soft" disabled={i === 0} onClick={() => setAt(i - 1)}>Back</button><button className="btn btn-main" disabled={i === steps.length - 1} onClick={() => setAt(i + 1)}>Next step</button></div>
          <div className="tbl mt-7"><table><thead><tr><th></th><th>Two-phase commit</th><th>Saga</th></tr></thead><tbody>
            <tr><td>Others see half a trip</td><td>Never</td><td>For a while</td></tr><tr><td>Locks held across services</td><td>Yes</td><td>No</td></tr><tr><td>Coordinator dies</td><td>Everyone may be stuck</td><td>Continues later</td></tr><tr><td>You must write</td><td>Nothing extra</td><td>An undo for each step</td></tr>
          </tbody></table></div>
        </>
      }
      controls={
        <>
          <Choice label="Method" value={mode} options={[["2pc", "Two-phase commit"], ["saga", "Saga"]]} onChange={(m) => { setMode(m); setAt(0); }} />
          <Choice label="What goes wrong" value={trouble} options={[["none", "Nothing"], ["refuse", "Hotel is full"], ["crash", "Coordinator crashes"]]} onChange={(t) => { setTrouble(t); setAt(0); }} />
          <p className="text-[15px] text-mute">Run the crash with both methods. One leaves everybody locked and waiting, the other leaves a mess that can be tidied up. Between services owned by different teams, the mess is usually the better deal.</p>
        </>
      }
    />
  );
}

export function ConflictLab() {
  const [s, setS] = useState<Likes>(() => like(like(newLikes(), 0), 1));
  const [a, b] = s.devices, order = compareClocks(a.clock, b.clock);
  const NAME = ["Phone", "Laptop"] as const;
  const sum = (d: Likes["devices"][0]) => d.counts[0] + d.counts[1];
  const verdict = { same: "Both have seen the same likes.", first: "The phone has seen everything the laptop has, and more. Its copy simply replaces the other.", second: "The laptop has seen everything the phone has, and more. Its copy simply replaces the other.", conflict: "Each has likes the other hasn't seen. That's a real conflict, and a clock on the wall wouldn't have told you." }[order];
  return (
    <Panel
      stage={
        <>
          <Big note="likes really happened. Both devices are offline until you sync them.">{s.truth}</Big>
          <div className="grid gap-3 sm:grid-cols-2">
            {([0, 1] as const).map((i) => {
              const d = s.devices[i];
              return (
                <div key={i} className="rounded-lg bg-raised p-4">
                  <div className="flex items-center justify-between gap-2"><h3 className="text-lg">{NAME[i]}</h3><button className="btn btn-main btn-sm" onClick={() => setS(like(s, i))}>Add a like</button></div>
                  <dl className="num mt-3 space-y-1.5 text-[15px]">
                    <div className="flex justify-between"><dt className="text-mute">Last write wins</dt><dd className={`font-semibold ${d.lww < sum(d) ? "text-fail" : ""}`}>{d.lww}</dd></div>
                    <div className="flex justify-between"><dt className="text-mute">Merging counter</dt><dd className="font-semibold">{sum(d)} <span className="font-normal text-mute">({d.counts[0]} + {d.counts[1]})</span></dd></div>
                    <div className="flex justify-between"><dt className="text-mute">Version vector</dt><dd className="font-semibold">[{d.clock.join(", ")}]</dd></div>
                  </dl>
                </div>
              );
            })}
          </div>
          <p className="mt-4 min-h-12" aria-live="polite">{order === "same" && a.lww < s.truth ? `In step again, but last write wins kept one device's number and lost ${s.truth - a.lww} ${s.truth - a.lww === 1 ? "like" : "likes"}.` : verdict}</p>
          <div className="mt-2 flex flex-wrap gap-2"><button className="btn btn-main" disabled={order === "same"} onClick={() => setS(syncLikes(s))}>Sync them</button><button className="btn btn-soft" onClick={() => setS(newLikes())}>Start again</button></div>
        </>
      }
      controls={
        <>
          <p className="text-[15px]">Add likes on both devices, then sync.</p>
          <p className="text-[15px] text-mute"><strong className="text-ink">Last write wins</strong> keeps whichever number was saved most recently. Simple, and it throws the other away.</p>
          <p className="text-[15px] text-mute"><strong className="text-ink">A merging counter</strong> keeps a separate count for each device. Syncing takes the larger of each, so nothing is lost and order doesn&apos;t matter. This is the simplest CRDT.</p>
          <p className="text-[15px] text-mute"><strong className="text-ink">A version vector</strong> doesn&apos;t resolve anything. It tells you whether one copy is newer or whether they truly conflict.</p>
        </>
      }
    />
  );
}

export function GossipLab() {
  const [n, setN] = useState(100);
  const [fanout, setFanout] = useState(2);
  const [down, setDown] = useState(0.1);
  const [round, setRound] = useState(3);
  const g = useMemo(() => gossip(n, fanout, down), [n, fanout, down]);
  const last = g.known.length - 1, at = Math.min(round, last);
  return (
    <Panel
      stage={
        <>
          <Big note={at === last ? `Every running machine knows after ${last} rounds, and nobody was in charge.` : `running machines know after round ${at}`}>{`${g.known[at]} of ${g.live}`}</Big>
          <div className="grid grid-cols-[repeat(20,minmax(0,1fr))] gap-1.5" role="img" aria-label={`${g.known[at]} of ${g.live} running machines have heard`}>
            {g.heard.map((h, i) => <span key={i} className={`aspect-square rounded-full ${h === -2 ? "hatch" : ""}`} style={{ background: h === -2 ? undefined : h >= 0 && h === at && at > 0 ? "var(--load)" : h >= 0 && h <= at ? "var(--ink)" : "var(--raised)" }} />)}
          </div>
          <Legend items={[["Heard it this round", "load"], ["Already knew", "ink"], ["Down", "hatch"]]} />
          <div className="mt-4 flex gap-2"><button className="btn btn-main" disabled={at === last} onClick={() => setRound(at + 1)}>Next round</button><button className="btn btn-soft" onClick={() => setRound(0)}>Start again</button></div>
          <h3 className="mb-2 mt-7 text-lg">Machines that know, by round</h3>
          <div className="space-y-1">{g.known.map((k, i) => <Bar key={i} label={`Round ${i}`} value={k} max={g.live} text={String(k)} tone={i === at ? "load" : "ink"} />)}</div>
        </>
      }
      controls={
        <>
          <Slider label="Machines" min={20} max={400} step={20} value={n} text={String(n)} onChange={setN} />
          <Stepper label="Each tells, per round" value={fanout} min={1} max={5} onChange={setFanout} />
          <Slider label="Machines that are down" min={0} max={0.5} step={0.05} value={down} text={pct(down)} onChange={setDown} />
          <p className="num text-[15px] text-mute">{g.sent[last].toLocaleString("en-US")} messages in all, spread evenly instead of all coming from one machine.</p>
          <p className="text-[15px] text-mute">Double the machines and it takes about one more round. Take half of them down and the news still gets through. Clusters use this to learn who has joined and who has died.</p>
        </>
      }
    />
  );
}
