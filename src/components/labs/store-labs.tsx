"use client";
import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Bar, Big, Choice, Legend, Panel } from "./ui";
import { Slider } from "../playground/inspector";
import { MEM, ORDERS, PLACES, SHARDS, VECTORS, geohash, hyperLogLog, lsmCompact, lsmGet, lsmPut, nearby, newLsm, rank, shardReport, vectorSearch, type Lsm, type Pt, type ShardKey } from "@/lib/algos-more";
import { bytes, fromLog, pct, toLog } from "@/lib/format";

const KEYS: Record<ShardKey, [string, string]> = {
  order: ["Order ID", "Spreads perfectly, but one customer's orders end up everywhere, so listing them asks every shard."],
  customer: ["Customer", "One customer's orders sit together. One huge customer makes one huge shard."],
  date: ["Date", "Old shards go quiet and today's takes every write. Great for deleting old data, terrible for load."],
  country: ["Country", "Few values, very uneven. Most shards stay empty and you can't split the largest one."],
  salted: ["Customer + 4 parts", "Each customer is split over up to four places. The big one spreads out, and listing their orders asks four shards."],
};
export function ShardKeyLab() {
  const [key, setKey] = useState<ShardKey>("customer");
  const r = shardReport(key);
  const peak = Math.max(...r.all) / ORDERS.length, now = r.today.reduce((a, b) => a + b, 0), hot = Math.max(...r.today) / now;
  return (
    <Panel
      stage={
        <>
          <Big note={`of all orders sit on the fullest shard. An even split would be ${pct(1 / SHARDS)}.`}>{pct(peak)}</Big>
          <h3 className="mb-2 text-lg">Orders on each shard</h3>
          <div className="space-y-1.5">{r.all.map((v, i) => <Bar key={i} label={`Shard ${i + 1}`} value={v} max={Math.max(...r.all)} text={v.toLocaleString("en-US")} tone={v / ORDERS.length > 0.2 ? "load" : "ink"} />)}</div>
          <h3 className="mb-2 mt-7 text-lg">Shards each question has to ask</h3>
          <div className="space-y-1.5">
            <Bar label="One order" value={r.one} max={SHARDS} text={`${r.one} of ${SHARDS}`} tone={r.one > 4 ? "load" : "ink"} />
            <Bar label="A customer" value={r.customer} max={SHARDS} text={`${r.customer} of ${SHARDS}`} tone={r.customer > 4 ? "load" : "ink"} />
            <Bar label="One day" value={r.day} max={SHARDS} text={`${r.day} of ${SHARDS}`} tone={r.day > 4 ? "load" : "ink"} />
          </div>
          <p className="num mt-5 text-[15px]">Today&apos;s busiest shard takes {pct(hot)} of new writes.</p>
        </>
      }
      controls={
        <>
          <Choice label="Split orders by" value={key} options={(Object.keys(KEYS) as ShardKey[]).map((k) => [k, KEYS[k][0]] as const)} onChange={setKey} />
          <p className="text-[15px] text-mute">{KEYS[key][1]}</p>
          <p className="text-[15px] text-mute">No key wins everything. Choose the one that makes your most common question cheap, then check that it doesn&apos;t create a hot shard. The data is 4,000 orders where one customer places a fifth of them.</p>
        </>
      }
    />
  );
}

const FRUIT = ["apple", "banana", "cherry", "date", "elder", "fig", "grape", "honey"];
const START_LSM = ["cherry", "apple", "fig", "date", "banana", "apple", "grape", "honey", "cherry", "elder"].reduce(lsmPut, newLsm());
export function LsmLab() {
  const [s, setS] = useState<Lsm>(START_LSM);
  const [read, setRead] = useState<string | null>("date");
  const [bloom, setBloom] = useState<"no" | "yes">("no");
  const got = read ? lsmGet(s, read, bloom === "yes") : null;
  const rows = s.files.reduce((a, f) => a + f.length, 0);
  const cell = (k: string, v: number, hit: boolean) => <span key={k} className={`num rounded-md px-2 py-1 text-sm ${hit ? "bg-inv text-inv-ink" : "bg-sunk"}`}>{k} <span className="opacity-70">v{v}</span></span>;
  const box = (at: number) => (got?.looked.includes(at) ? "outline-2 outline-load" : "");
  return (
    <Panel
      stage={
        <>
          <Big note={read ? `checked to find ${read}${got!.found ? `, version ${got!.found}` : ", which isn't there"}` : "Pick a key to read."}>{got ? `${got.looked.length} ${got.looked.length === 1 ? "place" : "places"}` : "Ready"}</Big>
          <h3 className="mb-1.5 text-base">In memory</h3>
          <div className={`flex min-h-13 flex-wrap items-center gap-1.5 rounded-lg bg-raised p-2.5 ${box(-1)}`}>{s.memory.length ? s.memory.map(([k, v]) => cell(k, v, k === read && got?.found === v)) : <span className="text-sm text-mute">Empty. It was just written to disk.</span>}</div>
          <h3 className="mb-1.5 mt-5 text-base">On disk, newest first</h3>
          <ol className="space-y-2">
            {s.files.map((f, i) => <li key={`${s.version}-${i}`} className={`flex flex-wrap items-center gap-1.5 rounded-lg bg-raised p-2.5 ${box(i)}`}>{f.map(([k, v]) => cell(k, v, k === read && got?.found === v))}</li>)}
            {!s.files.length && <li className="rounded-lg bg-raised p-2.5 text-sm text-mute">No files yet. The first appears after {MEM} keys.</li>}
          </ol>
          <p className="mt-3 text-[15px] text-mute" aria-live="polite">Files never change. A new version of a key goes in a new file, and the old one is ignored until a merge removes it.</p>
          <dl className="num mt-5 grid grid-cols-3 gap-4">
            <div><dt className="text-sm text-mute">Writes made</dt><dd className="text-xl font-semibold">{s.version}</dd></div>
            <div><dt className="text-sm text-mute">Rows written to disk</dt><dd className="text-xl font-semibold">{s.rewritten}</dd></div>
            <div><dt className="text-sm text-mute">Stale rows kept</dt><dd className="text-xl font-semibold">{rows - new Set(s.files.flat().map(([k]) => k)).size}</dd></div>
          </dl>
        </>
      }
      controls={
        <>
          <div><h3 className="mb-1 text-[15px] font-normal tracking-normal">Write a key</h3><div className="flex flex-wrap gap-1.5">{FRUIT.map((k) => <button key={k} className="btn btn-soft btn-sm" onClick={() => setS((x) => lsmPut(x, k))}>{k}</button>)}</div></div>
          <Choice label="Read a key" value={read ?? ""} options={[...FRUIT.slice(0, 5), "zebra"].map((k) => [k, k] as const)} onChange={setRead} />
          <Choice label="Bloom filter on each file" value={bloom} options={[["no", "Off"], ["yes", "On"]]} onChange={setBloom} />
          <button className="btn btn-main w-full" disabled={s.files.length < 2} onClick={() => setS(lsmCompact)}>Merge the files</button>
          <button className="btn btn-soft w-full" onClick={() => setS(newLsm())}>Start empty</button>
          <p className="text-[15px] text-mute">Read zebra with the filter off, then on. Without one, proving a key doesn&apos;t exist means checking every file.</p>
        </>
      }
    />
  );
}

const DOCS = [
  "Caching keeps popular data close to the people who read it",
  "A cache that never expires will serve old data",
  "Databases store data on disk and keep an index to find it",
  "Queues let a slow worker catch up after a busy hour",
  "The index of a book lists pages for each word",
  "Workers read jobs from a queue and write results to the database",
  "Load balancers spread requests over many servers",
  "Searching without an index means reading every page",
];
export function SearchLab() {
  const [q, setQ] = useState("indexing data");
  const [stem, setStem] = useState<"yes" | "no">("yes");
  const { terms, hits } = useMemo(() => rank(DOCS, q, stem === "yes"), [q, stem]);
  return (
    <Panel
      stage={
        <>
          <label htmlFor="lab-search" className="text-[15px]">Search these eight sentences</label>
          <input id="lab-search" className="field mt-1" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} />
          <h3 className="mb-2 mt-7 text-lg">What the index holds for each word</h3>
          <ul className="space-y-2">
            {terms.map((t) => (
              <li key={t.term} className="grid grid-cols-[6rem_minmax(0,1fr)_auto] items-center gap-3 text-[15px]">
                <span className="truncate font-medium">{t.term}</span>
                <span className="flex flex-wrap gap-1">{t.posts.size ? [...t.posts.keys()].map((d) => <span key={d} className="num grid size-7 place-items-center rounded-md bg-raised text-sm">{d + 1}</span>) : <span className="text-mute">Not in any sentence</span>}</span>
                <span className="num text-sm text-mute">{t.posts.size ? `weight ${t.idf.toFixed(1)}` : ""}</span>
              </li>
            ))}
            {!terms.length && <li className="text-mute">Type a word or two.</li>}
          </ul>
          <h3 className="mb-2 mt-7 text-lg">Results, best first</h3>
          <ol className="space-y-2" aria-live="polite">
            {hits.map((h) => <li key={h.doc} className="grid grid-cols-[1.75rem_minmax(0,1fr)_2.5rem] gap-3 border-b border-line pb-2"><span className="num grid size-7 place-items-center rounded-md bg-raised text-sm">{h.doc + 1}</span><span>{DOCS[h.doc]}</span><span className="num text-right font-medium">{h.score.toFixed(1)}</span></li>)}
            {terms.length > 0 && !hits.length && <li className="text-mute">Nothing matches.{stem === "no" && " Try reducing words to their stems."}</li>}
          </ol>
        </>
      }
      controls={
        <>
          <Choice label="Reduce words to their stem" value={stem} options={[["yes", "Yes"], ["no", "No"]]} onChange={setStem} />
          <p className="text-[15px] text-mute">With stems, indexing, indexes and index are the same word. Without them, “indexing” finds nothing here.</p>
          <div><p className="mb-1 text-[15px]">Try</p><div className="flex flex-wrap gap-1.5">{["the queue", "data", "cached pages", "slow database"].map((t) => <button key={t} className="btn btn-soft btn-sm" onClick={() => setQ(t)}>{t}</button>)}</div></div>
          <p className="text-[15px] text-mute">Rare words weigh more than common ones, repeats help less and less, and short sentences beat long ones. That formula is called BM25.</p>
        </>
      }
    />
  );
}

/** A square you can click, drag on or steer with the arrow keys. */
function Field({ at, onMove, label, children }: { at: Pt; onMove: (p: Pt) => void; label: string; children: React.ReactNode }) {
  const ref = useRef<SVGSVGElement>(null);
  const clamp = (v: number) => Math.min(0.99, Math.max(0.01, v));
  const go = (e: PointerEvent) => { const b = ref.current!.getBoundingClientRect(); onMove({ x: clamp((e.clientX - b.left) / b.width), y: clamp((e.clientY - b.top) / b.height) }); };
  const key = (e: KeyboardEvent) => {
    const d = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[e.key];
    if (!d) return;
    e.preventDefault();
    onMove({ x: clamp(at.x + d[0]), y: clamp(at.y + d[1]) });
  };
  return (
    <svg ref={ref} viewBox="0 0 400 400" tabIndex={0} role="application" aria-label={`${label} Use the arrow keys to move.`} className="mx-auto aspect-square w-full max-w-md cursor-crosshair touch-none rounded-lg bg-raised"
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); go(e); }} onPointerMove={(e) => { if (e.buttons) go(e); }} onKeyDown={key}>
      {children}
    </svg>
  );
}

export function GeoLab() {
  const [at, setAt] = useState<Pt>({ x: 0.51, y: 0.38 });
  const [bits, setBits] = useState(3);
  const [area, setArea] = useState<"one" | "nine">("one");
  const R = 0.11;
  const n = nearby(at, bits, R, area === "nine"), size = 400 / n.side, reach = area === "nine" ? 1 : 0;
  const x0 = Math.max(0, n.cx - reach), y0 = Math.max(0, n.cy - reach), x1 = Math.min(n.side - 1, n.cx + reach), y1 = Math.min(n.side - 1, n.cy + reach);
  return (
    <Panel
      stage={
        <>
          <Big note={`places in range found, by checking ${n.checked} of ${PLACES.length}${n.found < n.exist ? ". The rest are just over a cell border." : "."}`}>{`${n.found} of ${n.exist}`}</Big>
          <Field at={at} onMove={setAt} label="Map of places.">
            <rect x={x0 * size} y={y0 * size} width={(x1 - x0 + 1) * size} height={(y1 - y0 + 1) * size} fill="var(--sunk)" />
            {Array.from({ length: n.side - 1 }, (_, i) => <path key={i} d={`M${(i + 1) * size} 0V400M0 ${(i + 1) * size}H400`} stroke="var(--line)" />)}
            <circle cx={at.x * 400} cy={at.y * 400} r={R * 400} fill="none" stroke="var(--load)" strokeWidth="2" />
            {PLACES.map((p, i) => <circle key={i} cx={p.x * 400} cy={p.y * 400} r={n.inside[i] ? 4.5 : 3} fill={n.inside[i] ? (n.scanned[i] ? "var(--ink)" : "var(--fail)") : n.scanned[i] ? "var(--mute)" : "var(--line)"} />)}
            <circle cx={at.x * 400} cy={at.y * 400} r="5" fill="var(--load)" />
          </Field>
          <Legend items={[["Cells read", "sunk"], ["Found", "ink"], ["In range but missed", "fail"], ["You", "load"]]} />
          <p className="num mt-2 text-sm text-mute">Read as a world map, your spot&apos;s geohash is {geohash({ x: at.x, y: 1 - at.y }, 6)}.</p>
        </>
      }
      controls={
        <>
          <p className="text-[15px]">Drag on the map to look around.</p>
          <Slider label="Cell size" min={1} max={5} step={1} value={bits} text={`${2 ** bits} × ${2 ** bits} grid`} onChange={setBits} />
          <Choice label="Cells to read" value={area} options={[["one", "Only mine"], ["nine", "Mine and its neighbours"]]} onChange={setArea} />
          <p className="text-[15px] text-mute">Stand near a border and your closest café may be in the next cell. Reading the neighbours fixes that, as long as a cell is at least as wide as your search circle&apos;s radius. Make cells too large and you check places you don&apos;t need.</p>
        </>
      }
    />
  );
}

export function CountingLab() {
  const [unique, setUnique] = useState(50_000);
  const [bits, setBits] = useState(10);
  const h = useMemo(() => hyperLogLog(unique, bits), [unique, bits]);
  const exact = unique * 16, off = (h.estimate - unique) / unique;
  const shown = Array.from(h.regs.slice(0, 64)), top = Math.max(...shown, 1);
  return (
    <Panel
      stage={
        <>
          <Big note={`estimated, against ${unique.toLocaleString("en-US")} real visitors. ${Math.abs(off) < 0.0005 ? "Spot on." : `That's ${pct(Math.abs(off))} too ${off > 0 ? "high" : "low"}.`}`}>{Math.round(h.estimate).toLocaleString("en-US")}</Big>
          <h3 className="mb-2 text-lg">Memory needed</h3>
          <div className="space-y-2"><Bar label="Remember all" value={exact} max={Math.max(exact, h.bytes)} text={bytes(exact)} /><Bar label="HyperLogLog" value={h.bytes} max={Math.max(exact, h.bytes)} text={bytes(h.bytes)} tone="load" /></div>
          <h3 className="mb-2 mt-7 text-lg">{h.regs.length > 64 ? `First 64 of ${h.regs.length.toLocaleString("en-US")} counters` : `All ${h.regs.length} counters`}</h3>
          <svg viewBox="0 0 320 80" preserveAspectRatio="none" className="h-24 w-full" role="img" aria-label="Longest run of zeros seen by each counter">
            {shown.map((v, i) => <rect key={i} x={(i * 320) / shown.length} width={320 / shown.length - 1} y={80 - (v / top) * 78} height={(v / top) * 78} fill="var(--ink)" />)}
          </svg>
          <p className="mt-1 text-sm text-mute">Each visitor&apos;s ID becomes a random-looking number. A counter keeps only the longest run of leading zeros it has seen. Long runs are rare, so seeing one means many visitors went by.</p>
        </>
      }
      controls={
        <>
          <Slider label="Unique visitors" value={toLog(unique, 100, 200_000)} step={0.02} text={unique.toLocaleString("en-US")} onChange={(v) => setUnique(fromLog(v, 100, 200_000))} />
          <Slider label="Counters" min={4} max={14} step={1} value={bits} text={(2 ** bits).toLocaleString("en-US")} onChange={setBits} />
          <p className="num text-[15px] text-mute">Typical error with this many counters: {pct(1.04 / Math.sqrt(2 ** bits))}.</p>
          <p className="text-[15px] text-mute">Four times the counters halves the error. More visitors cost nothing extra. Two of these merge into one by taking the larger of each counter, so every server can count on its own.</p>
        </>
      }
    />
  );
}

export function VectorLab() {
  const [q, setQ] = useState<Pt>({ x: 0.34, y: 0.36 });
  const [probes, setProbes] = useState(1);
  const r = useMemo(() => vectorSearch(q, probes), [q, probes]);
  const { points, centres, list } = VECTORS;
  return (
    <Panel
      stage={
        <>
          <Big note={`of the 8 closest items found, by comparing ${r.checked} instead of ${points.length}`}>{pct(r.recall)}</Big>
          <Field at={q} onMove={setQ} label="Items placed by meaning.">
            {points.map((p, i) => {
              const seen = r.probed.includes(list[i]), hit = r.found.includes(i), miss = !hit && r.exact.includes(i);
              return <circle key={i} cx={p.x * 400} cy={p.y * 400} r={hit || miss ? 5.5 : 3.5} fill={miss ? "var(--fail)" : hit ? "var(--ink)" : seen ? "var(--mute)" : "var(--line)"} />;
            })}
            {centres.map((c, i) => <path key={i} d={`M${c.x * 400 - 6} ${c.y * 400}h12M${c.x * 400} ${c.y * 400 - 6}v12`} stroke={r.probed.includes(i) ? "var(--load)" : "var(--mute)"} strokeWidth="2.5" />)}
            <circle cx={q.x * 400} cy={q.y * 400} r="7" fill="var(--load)" stroke="var(--raised)" strokeWidth="2" />
          </Field>
          <Legend items={[["Your question", "load"], ["Answers returned", "ink"], ["Closer, but missed", "fail"]]} />
          <p className="mt-2 text-sm text-mute">Crosses mark the centre of each group. Orange ones were searched.</p>
        </>
      }
      controls={
        <>
          <p className="text-[15px]">Drag the question around the map.</p>
          <Slider label="Groups to search" min={1} max={9} step={1} value={probes} text={`${probes} of 9`} onChange={setProbes} />
          <p className="text-[15px] text-mute">Items are sorted into nine groups ahead of time. A search picks the nearest groups and looks only there. Put the question between two groups with one search and it misses neighbours next door.</p>
          <p className="text-[15px] text-mute">Real vectors have hundreds of directions instead of two, and there may be millions of them, but the trade is the same: speed against missing a few.</p>
        </>
      }
    />
  );
}
