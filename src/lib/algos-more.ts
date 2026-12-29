import { hash, rng } from "./algos";

/** More pure implementations behind the labs. Seeded, so results repeat. */

// Queueing -----------------------------------------------------------------
/** Average wait as a multiple of the service time (Sakasegawa's formula). `spread` is 0 when every job is alike. */
export function waitFactor(busy: number, workers: number, spread: number) {
  return (((1 + spread) / 2) * Math.pow(busy, Math.sqrt(2 * (workers + 1)) - 1)) / (workers * (1 - busy));
}

// Tail latency -------------------------------------------------------------
/** Chance that a page is slow when it waits for all `calls`. A hedged call is slow only if its backup is too. */
export const slowPage = (slow: number, calls: number, hedge: boolean) => 1 - Math.pow(1 - (hedge ? slow * slow : slow), calls);

// Connection setup ---------------------------------------------------------
export type Protocol = "tls12" | "tls13" | "quic" | "resumed" | "warm";
/** Round trips: opening the connection, agreeing on encryption, then the request itself. */
export const TRIPS: Record<Protocol, [number, number, number]> = { tls12: [1, 2, 1], tls13: [1, 1, 1], quic: [1, 0, 1], resumed: [0, 0, 1], warm: [0, 0, 1] };
/** With an edge server, setup happens nearby and only the request makes the long trip. */
export function firstByte(p: Protocol, rtt: number, edge: number | null) {
  const [open, secure, ask] = TRIPS[p];
  const near = edge ?? rtt;
  return { open: open * near, secure: secure * near, ask: ask * rtt };
}

// Cache stampede -----------------------------------------------------------
export type Guard = "none" | "single" | "stale" | "early";
/** One popular key that lives 2 seconds, over 6 seconds in 10 ms ticks. */
export function stampede(guard: Guard, rps: number, rebuild: number) {
  const r = rng(9), TTL = 200, ticks = 600, need = Math.max(1, Math.round(rebuild / 10));
  const calls = new Array<number>(ticks).fill(0);
  let fresh = 0, waited = 0, owed = 0; // the tick the value was last stored
  let inflight: number[] = [];
  for (let t = 1; t < ticks; t++) {
    if (inflight.some((d) => d <= t)) { fresh = t; inflight = inflight.filter((d) => d > t); }
    owed += rps / 100;
    const n = Math.floor(owed);
    owed -= n;
    for (let i = 0; i < n; i++) {
      const age = t - fresh, valid = age < TTL;
      const lead = age - (TTL - need * 3);
      const refresh = !valid || (guard === "early" && lead > 0 && inflight.length === 0 && r() < 0.05);
      if (!refresh) continue;
      const alone = inflight.length === 0;
      if (guard === "none" || alone) { calls[t]++; inflight.push(t + need); }
      if (!valid && guard !== "stale") waited++;
    }
  }
  return { calls, total: calls.reduce((a, b) => a + b, 0), peak: Math.max(...calls.map((_, i) => calls.slice(i, i + need).reduce((a, b) => a + b, 0))), waited };
}

// Circuit breaker ----------------------------------------------------------
export type Call = "ok" | "timeout" | "skipped";
/** One call every 100 ms for 60 s. The dependency is broken between `from` and `to` seconds. */
export function breakerRun(o: { on: boolean; threshold: number; cool: number; from: number; to: number }) {
  const calls: Call[] = [], states: ("closed" | "open" | "half")[] = [];
  let state: "closed" | "open" | "half" = "closed", fails = 0, openedAt = 0;
  for (let i = 0; i < 600; i++) {
    const t = i / 10, broken = t >= o.from && t < o.to;
    if (state === "open" && t - openedAt >= o.cool) state = "half";
    states.push(state);
    if (state === "open") { calls.push("skipped"); continue; }
    calls.push(broken ? "timeout" : "ok");
    if (!broken) { fails = 0; state = "closed"; continue; }
    fails++;
    if (o.on && (state === "half" || fails >= o.threshold)) { state = "open"; openedAt = t; }
  }
  const count = (c: Call) => calls.filter((x) => x === c).length;
  const back = calls.findIndex((c, i) => i / 10 >= o.to && c === "ok");
  return { calls, states, timeouts: count("timeout"), skipped: count("skipped"), recovery: back < 0 ? null : back / 10 - o.to };
}

// Shard keys ---------------------------------------------------------------
export type ShardKey = "order" | "customer" | "date" | "country" | "salted";
export interface Order { id: number; customer: number; day: number; country: number }
export const SHARDS = 8;
export const ORDERS: Order[] = (() => {
  const r = rng(21);
  return Array.from({ length: 4000 }, (_, id) => ({
    id, day: Math.floor((id / 4000) * 80),
    // Customer 0 is a big business that places a fifth of all orders.
    customer: r() < 0.2 ? 0 : 1 + Math.floor(r() * 900),
    country: [0, 0, 0, 0, 0, 1, 1, 2, 3, 4][Math.floor(r() * 10)],
  }));
})();
export function shardOf(key: ShardKey, o: Order) {
  switch (key) {
    case "order": return hash(`o${o.id}`) % SHARDS;
    case "customer": return hash(`c${o.customer}`) % SHARDS;
    case "date": return Math.min(SHARDS - 1, Math.floor(o.day / 10));
    case "country": return hash(`n${o.country}`) % SHARDS;
    case "salted": return hash(`c${o.customer}#${o.id % 4}`) % SHARDS;
  }
}
export function shardReport(key: ShardKey) {
  const all = new Array<number>(SHARDS).fill(0), today = new Array<number>(SHARDS).fill(0);
  for (const o of ORDERS) { all[shardOf(key, o)]++; if (o.day >= 78) today[shardOf(key, o)]++; }
  const touched = (os: Order[]) => new Set(os.map((o) => shardOf(key, o))).size;
  // An order's id alone tells you its shard only when the id is the key.
  return { all, today, one: key === "order" ? 1 : SHARDS, customer: key === "order" || key === "date" || key === "country" ? SHARDS : touched(ORDERS.filter((o) => o.customer === 0)), day: key === "date" ? 1 : SHARDS };
}

// Log-structured merge tree ------------------------------------------------
export interface Lsm { memory: [string, number][]; files: [string, number][][]; rewritten: number; version: number }
export const MEM = 4;
export const newLsm = (): Lsm => ({ memory: [], files: [], rewritten: 0, version: 0 });
const sorted = (rows: [string, number][]) => [...rows].sort((a, b) => (a[0] < b[0] ? -1 : 1));
export function lsmPut(s: Lsm, key: string): Lsm {
  const version = s.version + 1;
  const memory = sorted([...s.memory.filter(([k]) => k !== key), [key, version]]);
  if (memory.length < MEM) return { ...s, memory, version };
  return { memory: [], files: [memory, ...s.files], rewritten: s.rewritten + memory.length, version };
}
/** Merges every file into one, keeping only the newest version of each key. */
export function lsmCompact(s: Lsm): Lsm {
  const merged = new Map<string, number>();
  for (const f of [...s.files].reverse()) for (const [k, v] of f) merged.set(k, v);
  const file = sorted([...merged]);
  return file.length ? { ...s, files: [file], rewritten: s.rewritten + file.length } : s;
}
/** `looked` lists the places checked: -1 is memory, then file positions, newest first. */
export function lsmGet(s: Lsm, key: string, bloom: boolean): { found: number | null; looked: number[] } {
  const hit = s.memory.find(([k]) => k === key);
  if (hit) return { found: hit[1], looked: [-1] };
  const looked = [-1];
  for (let i = 0; i < s.files.length; i++) {
    const row = s.files[i].find(([k]) => k === key);
    if (!row && bloom) continue;
    looked.push(i);
    if (row) return { found: row[1], looked };
  }
  return { found: null, looked };
}

// Text search --------------------------------------------------------------
export const words = (s: string, stem: boolean) =>
  (s.toLowerCase().match(/[a-z0-9]+/g) ?? []).map((w) => (stem && w.length > 3 ? w.replace(/(ing|ed|s)$/, "").replace(/e$/, "") : w));
export function buildIndex(docs: string[], stem: boolean) {
  const index = new Map<string, Map<number, number>>();
  docs.forEach((d, i) => { for (const w of words(d, stem)) { const p = index.get(w) ?? new Map<number, number>(); p.set(i, (p.get(i) ?? 0) + 1); index.set(w, p); } });
  return index;
}
/** BM25, the ranking formula most search engines start from. */
export function rank(docs: string[], query: string, stem: boolean) {
  const index = buildIndex(docs, stem), len = docs.map((d) => words(d, stem).length);
  const avg = len.reduce((a, b) => a + b, 0) / docs.length;
  const terms = [...new Set(words(query, stem))].map((term) => {
    const posts = index.get(term) ?? new Map<number, number>();
    return { term, posts, idf: Math.log(1 + (docs.length - posts.size + 0.5) / (posts.size + 0.5)) };
  });
  const scores = docs.map((_, i) => ({ doc: i, score: terms.reduce((a, t) => { const f = t.posts.get(i) ?? 0; return a + (t.idf * f * 2.2) / (f + 1.2 * (0.25 + (0.75 * len[i]) / avg)); }, 0) }));
  return { terms, hits: scores.filter((s) => s.score > 0).sort((a, b) => b.score - a.score) };
}

// Geographic cells ---------------------------------------------------------
export interface Pt { x: number; y: number }
export const PLACES: Pt[] = (() => { const r = rng(17); return Array.from({ length: 260 }, () => ({ x: r(), y: r() })); })();
export function nearby(at: Pt, bits: number, radius: number, neighbours: boolean) {
  const side = 2 ** bits, cell = (v: number) => Math.min(side - 1, Math.floor(v * side));
  const reach = neighbours ? 1 : 0;
  const scanned = PLACES.map((p) => Math.abs(cell(p.x) - cell(at.x)) <= reach && Math.abs(cell(p.y) - cell(at.y)) <= reach);
  const inside = PLACES.map((p) => Math.hypot(p.x - at.x, p.y - at.y) <= radius);
  return {
    side, cx: cell(at.x), cy: cell(at.y), scanned, inside,
    checked: scanned.filter(Boolean).length, found: scanned.filter((s, i) => s && inside[i]).length, exist: inside.filter(Boolean).length,
  };
}
/** Interleaves the bits of both coordinates, five to a letter, as geohash does. */
export function geohash(at: Pt, letters: number) {
  const ABC = "0123456789bcdefghjkmnpqrstuvwxyz";
  let x0 = 0, x1 = 1, y0 = 0, y1 = 1, out = "", even = true;
  while (out.length < letters) {
    let n = 0;
    for (let b = 0; b < 5; b++) {
      if (even) { const m = (x0 + x1) / 2; if (at.x >= m) { n = n * 2 + 1; x0 = m; } else { n *= 2; x1 = m; } }
      else { const m = (y0 + y1) / 2; if (at.y >= m) { n = n * 2 + 1; y0 = m; } else { n *= 2; y1 = m; } }
      even = !even;
    }
    out += ABC[n];
  }
  return out;
}

// HyperLogLog --------------------------------------------------------------
export function hyperLogLog(unique: number, bits: number) {
  const m = 2 ** bits, regs = new Uint8Array(m);
  for (let i = 0; i < unique; i++) {
    const h = hash(`visitor-${i}`);
    const at = h >>> (32 - bits), rest = (h << bits) >>> 0;
    const zeros = Math.min(32 - bits, Math.clz32(rest)) + 1;
    if (zeros > regs[at]) regs[at] = zeros;
  }
  const alpha = m === 16 ? 0.673 : m === 32 ? 0.697 : m === 64 ? 0.709 : 0.7213 / (1 + 1.079 / m);
  let sum = 0, empty = 0;
  for (const v of regs) { sum += 2 ** -v; if (!v) empty++; }
  let estimate = (alpha * m * m) / sum;
  if (estimate <= 2.5 * m && empty) estimate = m * Math.log(m / empty);
  return { estimate, regs, bytes: (m * 6) / 8 };
}

// Vector search ------------------------------------------------------------
export const VECTORS = (() => {
  const r = rng(33), K = 9;
  const centres = Array.from({ length: K }, (_, i) => ({ x: 0.17 + (i % 3) * 0.33 + (r() - 0.5) * 0.12, y: 0.17 + Math.floor(i / 3) * 0.33 + (r() - 0.5) * 0.12 }));
  const points = Array.from({ length: 270 }, (_, i) => { const c = centres[i % K]; const n = () => (r() + r() + r() - 1.5) * 0.21; return { x: Math.min(0.99, Math.max(0.01, c.x + n())), y: Math.min(0.99, Math.max(0.01, c.y + n())) }; });
  const far = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
  const list = points.map((p) => centres.reduce((best, c, i) => (far(p, c) < far(p, centres[best]) ? i : best), 0));
  return { centres, points, list };
})();
export function vectorSearch(q: Pt, probes: number, k = 8) {
  const { centres, points, list } = VECTORS;
  const d = (p: Pt) => Math.hypot(p.x - q.x, p.y - q.y);
  const order = centres.map((c, i) => [d(c), i]).sort((a, b) => a[0] - b[0]).slice(0, probes).map((x) => x[1]);
  const top = (ids: number[]) => ids.sort((a, b) => d(points[a]) - d(points[b])).slice(0, k);
  const pool = points.map((_, i) => i).filter((i) => order.includes(list[i]));
  const checked = pool.length + centres.length;
  const found = top(pool), exact = top(points.map((_, i) => i));
  return { probed: order, found, exact, checked, recall: exact.filter((i) => found.includes(i)).length / k };
}

// Delivery guarantees ------------------------------------------------------
export type AckMode = "before" | "after" | "keyed";
export type Crash = "none" | "early" | "late";
/** A worker reads "charge $20", crashes or not, and restarts. */
export function deliver(mode: AckMode, crash: Crash) {
  const log: { text: string; bad?: boolean }[] = [];
  let charges = 0, waiting = true;
  const seen = new Set<string>();
  for (let attempt = 1; attempt <= 2 && waiting; attempt++) {
    const dies = attempt === 1 ? crash : "none";
    log.push({ text: attempt === 1 ? "The worker reads the message." : "The worker restarts. The queue still has the message, so it reads it again." });
    if (mode === "before") { waiting = false; log.push({ text: "It confirms the message at once, so the queue deletes it." }); }
    if (dies === "early") { log.push({ text: "It crashes before charging the card.", bad: true }); continue; }
    if (mode === "keyed" && seen.has("order-7")) log.push({ text: "It asks to charge for order-7. That key was already used, so nothing is charged." });
    else { charges++; seen.add("order-7"); log.push({ text: mode === "keyed" ? "It charges $20 with the key order-7." : "It charges $20." }); }
    if (dies === "late") { log.push({ text: mode === "before" ? "It crashes after charging the card." : "It crashes before it can confirm the message.", bad: true }); continue; }
    if (mode !== "before") { waiting = false; log.push({ text: "It confirms the message, so the queue deletes it." }); }
  }
  if (mode === "before" && crash !== "none") log.push({ text: charges ? "The worker restarts. The queue is empty, and the work was done." : "The worker restarts. The queue is empty, so nobody ever charges the card.", bad: !charges });
  return { log, charges };
}

// Consumer groups ----------------------------------------------------------
export function groupPlan(partitions: number, consumers: number, hot: boolean) {
  const load = new Array<number>(partitions).fill(0);
  const keys = Array.from({ length: 60 }, (_, i) => `account-${i}`);
  keys.forEach((k, i) => { load[hash(k) % partitions] += hot && i === 0 ? 60 : 1; });
  const total = load.reduce((a, b) => a + b, 0);
  const share = load.map((l) => l / total);
  const owner = load.map((_, p) => p % consumers);
  const each = Array.from({ length: consumers }, (_, c) => share.reduce((a, s, p) => a + (owner[p] === c ? s : 0), 0));
  return { share, owner, each, idle: Math.max(0, consumers - partitions), speedup: 1 / Math.max(...each) };
}

// Event-time windows -------------------------------------------------------
export interface Ev { made: number; seen: number }
export const EVENTS: Ev[] = (() => {
  const r = rng(12);
  return Array.from({ length: 140 }, (_, i) => {
    const made = (i / 140) * 60;
    // Most arrive within a second. Some phones were in a tunnel.
    return { made, seen: made + (r() < 0.14 ? 3 + r() * 14 : r() * 1.2) };
  }).sort((a, b) => a.seen - b.seen);
})();
export function windows(size: number, wait: number) {
  const n = Math.ceil(60 / size);
  const real = new Array<number>(n).fill(0), counted = new Array<number>(n).fill(0);
  let newest = 0;
  const late = EVENTS.map((e) => {
    const w = Math.min(n - 1, Math.floor(e.made / size));
    real[w]++;
    newest = Math.max(newest, e.made);
    // The window shuts once events this much newer than its end have been seen.
    const shut = newest - wait >= (w + 1) * size;
    if (!shut) counted[w]++;
    return shut;
  });
  return { real, counted, late, missed: late.filter(Boolean).length };
}

// Two-phase commit and sagas -----------------------------------------------
export type Trouble = "none" | "refuse" | "crash";
export type Part = "waiting" | "held" | "done" | "refused" | "undone";
export interface TripStep { text: string; parts: [Part, Part, Part]; bad?: boolean }
export function bookTrip(mode: "2pc" | "saga", trouble: Trouble): TripStep[] {
  if (mode === "2pc") {
    const ask: TripStep = { text: "The coordinator asks all three to get ready.", parts: ["waiting", "waiting", "waiting"] };
    if (trouble === "refuse") return [ask,
      { text: "Flight and card lock what they need and vote yes. The hotel is full and votes no.", parts: ["held", "refused", "held"], bad: true },
      { text: "One no is enough. The coordinator tells everyone to cancel, and the locks are released. Nobody ever saw half a trip.", parts: ["undone", "refused", "undone"] }];
    const yes: TripStep = { text: "All three lock what they need, write it down and vote yes. From here none may change its mind.", parts: ["held", "held", "held"] };
    if (trouble === "crash") return [ask, yes,
      { text: "The coordinator crashes before announcing the result. All three have promised to wait, so their locks stay held and other customers are blocked.", parts: ["held", "held", "held"], bad: true },
      { text: "Only when the coordinator comes back and reads its log can everyone finish.", parts: ["done", "done", "done"] }];
    return [ask, yes, { text: "The coordinator records the decision and tells everyone to commit.", parts: ["done", "done", "done"] }];
  }
  const start: TripStep = { text: "Nothing is locked. Each service will do its own step and save it for real.", parts: ["waiting", "waiting", "waiting"] };
  const flight: TripStep = { text: "The flight is booked and saved. Anyone can see it already.", parts: ["done", "waiting", "waiting"] };
  if (trouble === "refuse") return [start, flight,
    { text: "The hotel is full, so its step fails. The flight is still booked.", parts: ["done", "refused", "waiting"], bad: true },
    { text: "The saga runs the undo for each finished step: it cancels the flight. For a moment, half a trip was visible.", parts: ["undone", "refused", "waiting"] }];
  const hotel: TripStep = { text: "The hotel is booked and saved.", parts: ["done", "done", "waiting"] };
  if (trouble === "crash") return [start, flight, hotel,
    { text: "The coordinator crashes. Nothing is locked, so other customers carry on, but this trip is half finished.", parts: ["done", "done", "waiting"], bad: true },
    { text: "It restarts, reads how far it got and continues with the card. Each step must be safe to repeat.", parts: ["done", "done", "done"] }];
  return [start, flight, hotel, { text: "The card is charged. The trip is complete.", parts: ["done", "done", "done"] }];
}

// Conflicts ----------------------------------------------------------------
export interface Device { lww: number; at: number; counts: [number, number]; clock: [number, number] }
export interface Likes { t: number; devices: [Device, Device]; truth: number }
const blank = (): Device => ({ lww: 0, at: 0, counts: [0, 0], clock: [0, 0] });
export const newLikes = (): Likes => ({ t: 0, devices: [blank(), blank()], truth: 0 });
export function like(s: Likes, who: 0 | 1): Likes {
  const t = s.t + 1;
  const bump = (v: [number, number]): [number, number] => (who === 0 ? [v[0] + 1, v[1]] : [v[0], v[1] + 1]);
  const devices = s.devices.map((d, i) => (i === who ? { lww: d.lww + 1, at: t, counts: bump(d.counts), clock: bump(d.clock) } : d)) as [Device, Device];
  return { t, devices, truth: s.truth + 1 };
}
export type Order2 = "same" | "first" | "second" | "conflict";
/** Compares version vectors: one side is newer only if it has seen everything the other has. */
export function compareClocks(a: [number, number], b: [number, number]): Order2 {
  const ahead = a.some((v, i) => v > b[i]), behind = a.some((v, i) => v < b[i]);
  return ahead && behind ? "conflict" : ahead ? "first" : behind ? "second" : "same";
}
export function syncLikes(s: Likes): Likes {
  const [a, b] = s.devices, win = a.at >= b.at ? a : b;
  const max = (x: [number, number], y: [number, number]): [number, number] => [Math.max(x[0], y[0]), Math.max(x[1], y[1])];
  const one: Device = { lww: win.lww, at: win.at, counts: max(a.counts, b.counts), clock: max(a.clock, b.clock) };
  return { ...s, devices: [one, { ...one }] };
}

// Gossip -------------------------------------------------------------------
/** The round in which each machine hears the news. -1 is never, -2 is down. */
export function gossip(n: number, fanout: number, down: number, rounds = 40) {
  const r = rng(41);
  const heard: number[] = Array.from({ length: n }, (_, i) => (i > 0 && r() < down ? -2 : -1));
  heard[0] = 0;
  const known = [1], sent = [0];
  const live = heard.filter((h) => h !== -2).length;
  for (let round = 1; round <= rounds && known.at(-1)! < live; round++) {
    let calls = 0;
    const tellers = heard.map((h, i) => (h >= 0 ? i : -1)).filter((i) => i >= 0);
    for (let k = 0; k < tellers.length * fanout; k++) { calls++; const to = Math.floor(r() * n); if (heard[to] === -1) heard[to] = round; }
    known.push(heard.filter((h) => h >= 0).length);
    sent.push(sent.at(-1)! + calls);
  }
  return { heard, known, sent, live };
}

// Isolation ----------------------------------------------------------------
export type Isolation = "uncommitted" | "committed" | "snapshot" | "serializable";
export type Anomaly = "dirty" | "changing" | "lost" | "skew";
const LEVEL: Isolation[] = ["uncommitted", "committed", "snapshot", "serializable"];
/** The weakest level that prevents each anomaly, as PostgreSQL implements them (it has no true "uncommitted"). */
const STOPS: Record<Anomaly, Isolation> = { dirty: "committed", changing: "snapshot", lost: "snapshot", skew: "serializable" };
export const allows = (a: Anomaly, l: Isolation) => LEVEL.indexOf(l) < LEVEL.indexOf(STOPS[a]);
