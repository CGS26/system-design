/** Pure implementations behind the labs. Randomness is seeded so results repeat. */

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a with a final mix, so short similar strings spread out. */
export function hash(s: string, seed = 0): number {
  let h = (0x811c9dc5 ^ seed) >>> 0;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}

// Consistent hashing -------------------------------------------------------
export interface Point { at: number; node: string }
export function buildRing(nodes: string[], vnodes: number): Point[] {
  return nodes.flatMap((n) => Array.from({ length: vnodes }, (_, i) => ({ at: hash(`${n}#${i}`), node: n }))).sort((a, b) => a.at - b.at);
}
export function ringOwner(ring: Point[], key: string): string {
  const h = hash(key);
  let lo = 0, hi = ring.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (ring[mid].at < h) lo = mid + 1; else hi = mid;
  }
  return ring[lo % ring.length].node;
}
export const modOwner = (nodes: string[], key: string) => nodes[hash(key) % nodes.length];

// Load balancing -----------------------------------------------------------
export type Balancer = "round-robin" | "random" | "least-connections" | "two-choices";
export interface BalanceResult { depth: number[][]; p50: number; p99: number; served: number[] }
/** One slow server among equals. Arrivals are random; service times vary. */
export function balance(kind: Balancer, opts: { servers: number; load: number; slow: number; ticks?: number; seed?: number }): BalanceResult {
  const { servers, load, slow, ticks = 6000, seed = 7 } = opts;
  const r = rng(seed);
  const speed = Array.from({ length: servers }, (_, i) => (i === 0 ? slow : 1));
  const total = speed.reduce((a, b) => a + b, 0);
  const queues: { born: number; left: number }[][] = speed.map(() => []);
  const depth: number[][] = [];
  const waits: number[] = [];
  const served = speed.map(() => 0);
  let turn = 0;
  const mean = 10;
  for (let t = 0; t < ticks; t++) {
    let arrivals = (load * total) / mean;
    while (arrivals > 0) {
      if (r() < Math.min(1, arrivals)) {
        const a = Math.floor(r() * servers), b = Math.floor(r() * servers);
        const pick =
          kind === "round-robin" ? turn++ % servers
          : kind === "random" ? a
          : kind === "two-choices" ? (queues[a].length <= queues[b].length ? a : b)
          : queues.reduce((best, q, i) => (q.length < queues[best].length ? i : best), 0);
        queues[pick].push({ born: t, left: mean * (0.4 + r() * 1.2) });
      }
      arrivals -= 1;
    }
    queues.forEach((q, i) => {
      let work = speed[i];
      while (q.length && work > 0) {
        const use = Math.min(work, q[0].left);
        q[0].left -= use; work -= use;
        if (q[0].left <= 1e-9) { waits.push(t - q[0].born + 1); served[i]++; q.shift(); }
      }
    });
    if (t % 60 === 0) depth.push(queues.map((q) => q.length));
  }
  // Requests still stuck count too, otherwise the worst queue would hide itself.
  queues.forEach((q) => q.forEach((x) => waits.push(ticks - x.born)));
  waits.sort((a, b) => a - b);
  return { depth, served, p50: waits[Math.floor(waits.length * 0.5)] ?? 0, p99: waits[Math.floor(waits.length * 0.99)] ?? 0 };
}

// Rate limiting ------------------------------------------------------------
export type Limiter = "fixed-window" | "sliding-window" | "token-bucket" | "leaky-bucket";
/** Times are in seconds. Returns whether each request is admitted. */
export function limit(kind: Limiter, times: number[], rate: number, burst: number): boolean[] {
  let tokens = burst, level = 0, last = 0;
  const log: number[] = [];
  const windows = new Map<number, number>();
  return times.map((t) => {
    const dt = t - last;
    last = t;
    switch (kind) {
      case "fixed-window": {
        const w = Math.floor(t), used = windows.get(w) ?? 0;
        if (used >= rate) return false;
        windows.set(w, used + 1);
        return true;
      }
      case "sliding-window": {
        while (log.length && log[0] <= t - 1) log.shift();
        if (log.length >= rate) return false;
        log.push(t);
        return true;
      }
      case "token-bucket": {
        tokens = Math.min(burst, tokens + dt * rate);
        if (tokens < 1) return false;
        tokens -= 1;
        return true;
      }
      case "leaky-bucket": {
        // Admitted requests wait in the bucket and leave at a steady rate.
        level = Math.max(0, level - dt * rate);
        if (level + 1 > burst) return false;
        level += 1;
        return true;
      }
    }
  });
}

// Cache eviction -----------------------------------------------------------
export type Policy = "LRU" | "LFU" | "FIFO";
export type Pattern = "popular" | "scan" | "loop" | "shift";
export function accesses(p: Pattern, n = 2000, seed = 3): number[] {
  const r = rng(seed);
  const zipf = (size: number) => Math.min(size - 1, Math.floor(Math.pow(size, r()) - 1));
  return Array.from({ length: n }, (_, i) => {
    if (p === "loop") return i % 60;
    // Every so often a report reads a long run of rows nobody else wants.
    if (p === "scan") return i % 200 < 60 ? 1000 + i : zipf(200);
    if (p === "shift") return zipf(200) + Math.floor(i / 500) * 300;
    return zipf(200);
  });
}
export interface CacheStep { hit: boolean; evicted: number | null; keys: number[] }
export function runCache(policy: Policy, keys: number[], capacity: number, trace = 0): { hits: number; steps: CacheStep[] } {
  const store = new Map<number, number>(); // key -> use count, in eviction order
  let hits = 0;
  const steps: CacheStep[] = [];
  for (const k of keys) {
    const hit = store.has(k);
    let evicted: number | null = null;
    if (hit) {
      hits++;
      const c = store.get(k)! + 1;
      if (policy === "FIFO") store.set(k, c);
      else { store.delete(k); store.set(k, c); }
    } else {
      if (store.size >= capacity) {
        let victim = store.keys().next().value as number;
        if (policy === "LFU") {
          let least = Infinity;
          for (const [key, c] of store) if (c < least) { least = c; victim = key; }
        }
        store.delete(victim);
        evicted = victim;
      }
      store.set(k, 1);
    }
    if (steps.length < trace) steps.push({ hit, evicted, keys: [...store.keys()] });
  }
  return { hits, steps };
}

// Bloom filter -------------------------------------------------------------
export const bloomBits = (word: string, m: number, k: number) => {
  const a = hash(word), b = hash(word, 0x9e3779b9) | 1;
  return Array.from({ length: k }, (_, i) => ((a + Math.imul(i, b)) >>> 0) % m);
};
export const bloomRate = (m: number, k: number, n: number) => Math.pow(1 - Math.exp((-k * n) / m), k);

// Backoff ------------------------------------------------------------------
export type Backoff = "none" | "fixed" | "exponential" | "jitter";
/** Clients all fail at t=0. The server handles `cap` calls per 100 ms slot. */
export function retryStorm(kind: Backoff, clients: number, cap: number, slots = 100, seed = 5) {
  const r = rng(seed);
  const tries = new Array<number>(slots).fill(0);
  const ok = new Array<number>(slots).fill(0);
  let due: { at: number; n: number }[] = Array.from({ length: clients }, () => ({ at: 0, n: 0 }));
  let recovered = 0, total = 0, finished = -1;
  for (let s = 0; s < slots; s++) {
    const now = due.filter((d) => d.at === s);
    due = due.filter((d) => d.at !== s);
    tries[s] = now.length;
    total += now.length;
    // Overload wastes work: the further past capacity, the fewer calls succeed.
    const good = now.length <= cap ? now.length : Math.floor((cap * cap) / now.length);
    ok[s] = good;
    recovered += good;
    if (recovered === clients && finished < 0) finished = s;
    for (const d of now.slice(good)) {
      const n = d.n + 1;
      const window = Math.min(64, 2 ** n);
      const wait = kind === "none" ? 1 : kind === "fixed" ? 10 : kind === "exponential" ? window : 1 + Math.floor(r() * window * 2);
      due.push({ at: s + wait, n });
    }
  }
  return { tries, ok, recovered, total, finished };
}

// Raft ---------------------------------------------------------------------
export interface RaftNode { id: number; role: "follower" | "candidate" | "leader"; term: number; votedFor: number | null; votes: number[]; timer: number; timeout: number; up: boolean; log: number; commit: number }
export interface RaftMsg { from: number; to: number; kind: "vote?" | "vote" | "beat"; term: number; at: number; log: number }
export interface Raft { t: number; nodes: RaftNode[]; msgs: RaftMsg[]; seed: number; cut: boolean; events: string[] }
export const RAFT_DELAY = 6;
const BEAT = 10;

export function newRaft(n = 5): Raft {
  const r = rng(11);
  return {
    t: 0, msgs: [], seed: 11, cut: false, events: ["Everyone starts as a follower, waiting to hear from a leader."],
    nodes: Array.from({ length: n }, (_, id) => ({ id, role: "follower", term: 0, votedFor: null, votes: [], timer: 0, timeout: 30 + Math.floor(r() * 40), up: true, log: 0, commit: 0 })),
  };
}
/** With the network cut, nodes 0 and 1 are separated from 2, 3 and 4. */
const reach = (s: Raft, a: number, b: number) => !s.cut || a < 2 === b < 2;

export function raftStep(prev: Raft): Raft {
  const s: Raft = { ...prev, t: prev.t + 1, seed: prev.seed + 1, nodes: prev.nodes.map((n) => ({ ...n })), msgs: [], events: prev.events };
  const r = rng(s.seed * 7919);
  const say = (e: string) => { s.events = [e, ...s.events].slice(0, 6); };
  const majority = Math.floor(s.nodes.length / 2) + 1;
  const others = (id: number) => s.nodes.filter((n) => n.id !== id);
  const down = (n: RaftNode, term: number) => {
    if (n.role !== "follower") say(`Node ${n.id + 1} sees term ${term} and steps down.`);
    n.role = "follower"; n.term = term; n.votedFor = null; n.votes = [];
  };
  const beat = (n: RaftNode) => others(n.id).forEach((o) => s.msgs.push({ from: n.id, to: o.id, kind: "beat", term: n.term, at: s.t + RAFT_DELAY, log: n.log }));

  for (const m of prev.msgs) {
    if (m.at > s.t) { s.msgs.push(m); continue; }
    const n = s.nodes[m.to];
    if (!n.up || !s.nodes[m.from].up || !reach(s, m.from, m.to)) continue;
    if (m.term > n.term) down(n, m.term);
    if (m.kind === "vote?" && m.term === n.term && (n.votedFor === null || n.votedFor === m.from) && m.log >= n.log) {
      n.votedFor = m.from; n.timer = 0;
      s.msgs.push({ from: n.id, to: m.from, kind: "vote", term: n.term, at: s.t + RAFT_DELAY, log: n.log });
    } else if (m.kind === "vote" && n.role === "candidate" && m.term === n.term && !n.votes.includes(m.from)) {
      n.votes = [...n.votes, m.from];
      if (n.votes.length >= majority) {
        n.role = "leader"; n.timer = 0;
        say(`Node ${n.id + 1} has ${n.votes.length} of ${s.nodes.length} votes and leads term ${n.term}.`);
        beat(n);
      }
    } else if (m.kind === "beat" && m.term === n.term) {
      if (n.role === "candidate") n.role = "follower";
      n.timer = 0;
      // The leader's log wins: followers match it even if that drops entries.
      n.log = m.log;
    }
  }
  for (const n of s.nodes) {
    if (!n.up) continue;
    n.timer++;
    if (n.role === "leader") {
      if (n.timer >= BEAT) { n.timer = 0; beat(n); }
      const have = s.nodes.filter((o) => o.up && reach(s, n.id, o.id) && o.term === n.term && o.log >= n.log).length;
      if (have >= majority && n.commit < n.log) { n.commit = n.log; say(`Write ${n.log} is on a majority, so it is committed.`); }
    } else if (n.timer >= n.timeout) {
      n.role = "candidate"; n.term++; n.votedFor = n.id; n.votes = [n.id]; n.timer = 0; n.timeout = 30 + Math.floor(r() * 40);
      say(`Node ${n.id + 1} heard nothing for a while and asks for votes in term ${n.term}.`);
      others(n.id).forEach((o) => s.msgs.push({ from: n.id, to: o.id, kind: "vote?", term: n.term, at: s.t + RAFT_DELAY, log: n.log }));
    }
  }
  const lead = s.nodes.filter((n) => n.up && n.role === "leader").sort((a, b) => b.term - a.term)[0];
  if (lead) for (const n of s.nodes) if (n.up && n.term === lead.term && reach(s, lead.id, n.id)) n.commit = Math.min(n.log, Math.max(n.commit, lead.commit));
  return s;
}
