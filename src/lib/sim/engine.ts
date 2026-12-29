import { GLOBAL, KINDS, baseOf, eachOf, nodeCapacity, nodeCost, shareOf, stepsOf } from "./kinds";
import { EASY, qualityOf, workOf } from "./agents";
import { delayOf, rulesOf, worldOf } from "./world";
import type { AgentMetrics, AgentState, Graph, Kind, Metrics, NodeState, SimNode, SimState, Traffic } from "./types";

/**
 * A fluid-flow model: traffic is a rate, not individual requests. Each tick
 * pushes rates forward through the graph, then folds success and latency back
 * from the leaves to the client. It is deterministic, so the same design always
 * gets the same result.
 */

/** Static reads, dynamic reads, writes, and junk from attackers. */
type Cls = "s" | "r" | "w" | "x";
type Good = Exclude<Cls, "x">;
type Flow = Record<Cls, number>;
/** `deg` is the chance that an answer had to leave something out. */
interface Path { ok: number; p50: number; p99: number; deg: number }

const GOOD: Good[] = ["s", "r", "w"];
const COMPUTE: Kind[] = ["service", "fn"];
/** Anything that can receive a user's request and pass it on. */
const ORIGIN: Kind[] = ["dns", "waf", "lb", "gateway", "socket", "service", "fn"];
const PASS: Kind[] = ["dns", "waf", "lb", "gateway", "socket"];
export const JUNK_LEAK = 0.03; // junk a firewall fails to recognise
const COALESCE = 0.2; // writes left after a write-behind cache merges repeats
const MAX_WAIT = 1; // seconds a request will sit in a node's queue before timing out
/** People are given longer than machines before a request counts as lost. */
const waitOf = (n: SimNode) => n.wait ?? (n.kind === "human" ? 20 : MAX_WAIT);
const TRIES = 3; // attempts at a step when an agent saves its progress
/** The parts that exist only to serve agents. */
const AGENTIC: Kind[] = ["agent", "router", "tools", "memory", "guard", "human"];
const WRITE_COST = 2; // a database write costs this many reads
const DEAD: Path = { ok: 0, p50: 0, p99: 0, deg: 0 };
const FREE: Path = { ok: 1, p50: 0, p99: 0, deg: 0 };
/** One step after another: both must succeed and the delays add up. */
const join = (a: Path, b: Path): Path => ({ ok: a.ok * b.ok, p50: a.p50 + b.p50, p99: a.p99 + b.p99, deg: 1 - (1 - a.deg) * (1 - b.deg) });

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function topoOrder(g: Graph): string[] {
  const indeg = new Map(g.nodes.map((n) => [n.id, 0]));
  for (const e of g.edges) indeg.set(e.to, (indeg.get(e.to) ?? 0) + 1);
  const ready = g.nodes.filter((n) => !indeg.get(n.id)).map((n) => n.id);
  const out: string[] = [];
  while (ready.length) {
    const id = ready.shift()!;
    out.push(id);
    for (const e of g.edges) {
      if (e.from !== id) continue;
      const d = indeg.get(e.to)! - 1;
      indeg.set(e.to, d);
      if (d === 0) ready.push(e.to);
    }
  }
  return out;
}

function freshNode(n: SimNode): NodeState {
  return { in: 0, util: 0, queue: 0, dropped: 0, ok: n.dead ? 0 : 1, instances: n.instances, p50: 0, p99: 0, warm: 1, scaleClock: 0, downFor: 0, cold: 0, path: n.dead ? 0 : 1, open: {}, lag: {}, pace: 1 };
}

export function initSim(g: Graph): SimState {
  return {
    t: 0,
    nodes: Object.fromEntries(g.nodes.map((n) => [n.id, freshNode(n)])),
    flow: {},
    metrics: { offered: 0, goodput: 0, errorRate: 0, throttled: 0, degraded: 0, p50: 0, p99: 0, cost: 0 },
  };
}

export function step(g: Graph, traffic: Traffic, prev: SimState, dt = 0.1): SimState {
  const world = worldOf(g), rules = rulesOf(g);
  const byId = new Map(g.nodes.map((n) => [n.id, n]));
  const outs = new Map<string, SimNode[]>(g.nodes.map((n) => [n.id, []]));
  for (const e of g.edges) {
    const target = byId.get(e.to);
    if (target) outs.get(e.from)?.push(target);
  }
  const of = (id: string, ...kinds: Kind[]) => outs.get(id)!.filter((n) => kinds.includes(n.kind));
  const alive = (ns: SimNode[]) => ns.filter((n) => !n.dead);

  const st: Record<string, NodeState> = {};
  for (const n of g.nodes) {
    const p = prev.nodes[n.id];
    // Changing the instance count by hand takes effect at once.
    st[n.id] = p ? { ...p, open: { ...p.open }, lag: { ...p.lag }, instances: n.autoscale ? Math.max(p.instances, n.instances) : n.instances } : freshNode(n);
  }

  const flow: Record<string, number> = {};
  const inflow: Record<string, Flow> = Object.fromEntries(g.nodes.map((n) => [n.id, { s: 0, r: 0, w: 0, x: 0 }]));
  const send = (from: string, to: string, c: Cls, rate: number) => {
    if (rate <= 0) return;
    inflow[to][c] += rate;
    const k = `${from}>${to}`;
    flow[k] = (flow[k] ?? 0) + rate;
  };
  const weights = (from: string, to: SimNode[]) => {
    const w = to.map((t) => (byId.get(from)?.weighted ? nodeCapacity(t, st[t.id].instances) : 1));
    const sum = w.reduce((a, b) => a + b, 0) || 1;
    return w.map((x) => x / sum);
  };
  const spread = (from: string, to: SimNode[], c: Cls, rate: number) => {
    const w = weights(from, to);
    to.forEach((t, i) => send(from, t.id, c, rate * w[i]));
  };
  // Global components have no region of their own, so they take their caller's.
  const order = topoOrder(g);
  const region: Record<string, number> = {};
  for (const id of order) {
    const n = byId.get(id)!;
    const caller = g.edges.find((e) => e.to === id && region[e.from] !== undefined);
    region[id] = GLOBAL.includes(n.kind) ? (caller ? region[caller.from] : 0) : n.region ?? 0;
  }
  const hop = (a: string, b: string) => (GLOBAL.includes(byId.get(b)!.kind) ? 0 : delayOf(world, region[a], region[b]));
  /** Hit ratio a cache delivers right now, allowing for warm-up and overload. */
  const hitOf = (c: SimNode) => (c.dead ? 0 : (c.hit ?? 0) * st[c.id].warm * (prev.nodes[c.id]?.ok ?? 1));
  const missOf = (caches: SimNode[]) =>
    caches.length ? 1 - caches.reduce((a, c) => a + hitOf(c), 0) / caches.length : 1;
  /** Where a write aimed at a primary lands, following failover to a replica. */
  const primaryOf = (db: SimNode) => (db.dead ? alive(of(db.id, "replica"))[0] ?? db : db);
  const readStores = (id: string) => {
    const dbs = of(id, "db", "nosql");
    const copies = alive(of(id, "replica"));
    const local = copies.filter((x) => region[x.id] === region[id]);
    // A primary next door beats a replica in another region.
    const reps = local.length ? local : dbs.some((x) => !x.dead && region[x.id] === region[id]) ? [] : copies;
    // Replicas stand in for the relational primary, never for a separate key-value store.
    return reps.length ? [...reps, ...dbs.filter((n) => n.kind === "nosql")] : dbs.map(primaryOf);
  };
  const writeStores = (id: string) => of(id, "db", "nosql").map(primaryOf);
  /** Targets a pass-through component sends to right now. */
  const nextHops = (n: SimNode) => {
    const all = of(n.id, "cdn", ...ORIGIN);
    if (n.kind !== "dns") return alive(all);
    // Clients keep using a cached answer until it expires.
    const known = all.filter((x) => !x.dead || st[x.id].downFor < (n.ttl ?? 5));
    return n.standby ? known.slice(0, 1) : known;
  };
  /** Static files go to a CDN when there is one, everything else around it. */
  const split = (ns: SimNode[]) => {
    const edge = ns.filter((x) => x.kind === "cdn"), rest = ns.filter((x) => x.kind !== "cdn");
    return { files: edge.length ? edge : rest, dynamic: rest.length ? rest : edge };
  };
  const consumers = (id: string) => alive(of(id, "worker", "fn", "warehouse", "agent"));
  const loopOf = (a: SimNode) => ({ steps: stepsOf(a), limit: a.maxSteps, check: a.check, memory: of(a.id, "memory").some((m) => !m.dead) });
  /** How often a call to a part works right now. Several of the same kind cover for each other. */
  const answers = (ns: SimNode[]) => { const up = alive(ns); return up.length ? up.reduce((a, x) => a + (prev.nodes[x.id]?.path ?? 1), 0) / up.length : 0; };
  /** A saved task can wait for a part that's down. Otherwise it carries on and fails. */
  const stalled = (a: SimNode) => (["model,router", "tools", "guard", "human"] as const).some((ks) => { const ds = of(a.id, ...(ks.split(",") as Kind[])); return ds.length > 0 && answers(ds) < 0.05; });
  const drainOf = (w: SimNode) => {
    const cap = nodeCapacity(w, w.kind === "fn" ? w.instances : st[w.id].instances);
    return w.kind === "agent" && w.resume ? (stalled(w) ? 0 : cap * st[w.id].pace) : cap;
  };
  for (const a of g.nodes) {
    if (a.kind !== "agent") continue;
    // Told to slow down, a patient agent does, and its queue holds the rest.
    const uses = of(a.id, "model", "router", "tools", "guard", "human");
    const busiest = Math.max(0, ...[...uses, ...uses.flatMap((x) => (x.kind === "router" ? of(x.id, "model") : []))].filter((x) => !x.dead).map((x) => prev.nodes[x.id]?.util ?? 0));
    st[a.id].pace = clamp(busiest > 0.96 ? (st[a.id].pace * 0.94) / busiest : st[a.id].pace * 1.01, 0.001, 1);
  }
  const behind = (cs: SimNode[]) => cs.length > 0 && cs[0].mode === "behind";
  /** Failing, or so slow that callers would have given up. */
  const sick = (id: string) => (prev.nodes[id]?.path ?? 1) < 0.6 || (prev.nodes[id]?.p50 ?? 0) > rules.breakerSlow;
  const OPTIONAL: Kind[] = ["search", "model", "vector", "agent", "external", "service", "fn", "lb", "gateway"];
  for (const n of g.nodes) {
    if (n.dead) st[n.id].downFor += dt; else st[n.id].downFor = 0;
    if (!n.breaker || !COMPUTE.includes(n.kind)) { st[n.id].open = {}; continue; }
    for (const d of of(n.id, ...OPTIONAL)) {
      const left = (st[n.id].open[d.id] ?? 0) - dt;
      st[n.id].open[d.id] = left > 0 ? left : sick(d.id) ? rules.breakerWait : 0;
    }
  }
  /** While a breaker is open, only a trickle gets through to test the dependency. */
  const gate = (id: string, dep: SimNode) => (st[id].open[dep.id] > 0 ? 0.05 : 1);

  const errPrev = prev.metrics.errorRate;
  const offered = traffic.rps * (1 + traffic.retries * errPrev);
  const mix: Record<Good, number> = {
    s: traffic.read * traffic.static,
    r: traffic.read * (1 - traffic.static),
    w: 1 - traffic.read,
  };
  let throttled = 0;
  const admitted: Record<string, number> = {};

  /** Extra model work, in ordinary calls, caused by long prompts. */
  const heavy: Record<string, number> = {};
  /** Models a router can use, and the share of its steps that goes to the small ones. */
  const tiers = (id: string) => {
    const up = alive(of(id, "model")), small = up.filter((m) => m.tier === "small"), large = up.filter((m) => m.tier !== "small");
    return { small, large, share: !small.length ? 0 : !large.length ? 1 : byId.get(id)!.easy ?? EASY };
  };

  for (const id of order) {
    const n = byId.get(id)!;
    const s = st[id];
    const f = inflow[id];

    if (n.kind === "client") {
      const portion = (n.users ?? 1) / g.nodes.reduce((a, x) => a + (x.kind === "client" ? x.users ?? 1 : 0), 0);
      const { files, dynamic } = split(of(id, "cdn", ...ORIGIN));
      const total = offered * portion;
      spread(id, files, "s", total * mix.s);
      spread(id, dynamic, "r", total * mix.r);
      spread(id, dynamic, "w", total * mix.w);
      spread(id, dynamic, "x", (traffic.attack ?? 0) * portion);
      s.in = total;
      continue;
    }

    if (n.kind === "scheduler") {
      const running = !n.dead && prev.t % (n.every ?? 20) < (n.lasts ?? 5);
      s.in = running ? n.rate ?? 0 : 0;
      s.ok = n.dead ? 0 : 1;
      spread(id, alive(of(id, "queue", "stream", "worker", "service", "fn", "agent")), "w", s.in);
      continue;
    }

    let arriving = f.s + f.r + f.w + f.x;
    s.in = arriving;
    s.agent = undefined;
    if (n.dead) {
      Object.assign(s, { util: 0, queue: 0, dropped: arriving, ok: 0, warm: 0, p50: 0, p99: 0, cold: 0, lag: {} });
      continue;
    }
    s.warm = clamp(s.warm + dt / rules.cacheWarm, 0, 1);

    admitted[id] = 1;
    if (n.kind === "gateway" && n.limit !== undefined && arriving > n.limit) {
      throttled += ((arriving - n.limit) * (arriving - f.x)) / arriving;
      admitted[id] = n.limit / arriving;
      arriving = n.limit;
    }

    // Autoscaling moves toward 60% utilisation, up quickly and down slowly.
    if (n.autoscale) {
      const want = clamp(Math.ceil(arriving / (eachOf(n) * rules.scaleTarget)), n.instances, KINDS[n.kind].max);
      if (want === s.instances) s.scaleClock = 0;
      else {
        s.scaleClock += dt;
        if (s.scaleClock >= (want > s.instances ? rules.scaleAfter : Math.max(10, rules.scaleAfter))) {
          s.instances = want;
          s.scaleClock = 0;
        }
      }
    }

    if (n.kind === "fn") {
      const want = clamp(Math.ceil(arriving / (eachOf(n) * 0.9)), 1, n.instances);
      const had = prev.nodes[id]?.in ? prev.nodes[id].instances : 0;
      s.cold = want > had * 1.1 ? 1 : Math.max(0, s.cold - dt / 2);
      s.instances = want;
    }

    const isStore = n.kind === "db" || n.kind === "replica";
    const cap = nodeCapacity(n, s.instances);
    const base = baseOf(n) * (n.slow ?? 1) * (n.quorum ? 1.6 : 1);

    if (n.kind === "queue") {
      const workers = consumers(id);
      const drain = workers.reduce((a, w) => a + drainOf(w), 0);
      const accepted = Math.min(arriving, cap);
      const available = s.queue / dt + accepted;
      const out = Math.min(available, drain);
      s.queue = Math.max(0, (available - out) * dt);
      s.dropped = arriving - accepted;
      s.ok = arriving > 0 ? accepted / arriving : 1;
      s.util = arriving / cap;
      s.p50 = base;
      s.p99 = base * 2.5;
      for (const w of workers) send(id, w.id, "w", drain ? (out * drainOf(w)) / drain : 0);
      continue;
    }
    if (n.kind === "stream") {
      const accepted = Math.min(arriving, cap);
      const readers = consumers(id);
      s.lag = {};
      for (const w of readers) {
        const available = (prev.nodes[id]?.lag[w.id] ?? 0) / dt + accepted;
        const out = Math.min(available, drainOf(w));
        s.lag[w.id] = Math.max(0, (available - out) * dt);
        send(id, w.id, "w", out);
      }
      s.queue = Math.max(0, ...Object.values(s.lag));
      s.dropped = arriving - accepted;
      s.ok = arriving > 0 ? accepted / arriving : 1;
      s.util = arriving / cap;
      s.p50 = base;
      s.p99 = base * 2.5;
      continue;
    }

    // Reads are shared between copies of a replica, but every copy applies every write.
    const writeCost = WRITE_COST * (n.kind === "replica" ? s.instances : 1);
    const weight = arriving <= 0 ? 1
      : isStore ? (f.s + f.r + f.x + f.w * writeCost) / arriving
      : n.kind === "model" ? 1 + (heavy[id] ?? 0) / arriving
      : n.kind === "nosql" ? ((f.s + f.r + f.x) * (n.quorum ? 2 : 1) + f.w * 3) / arriving
      : 1;
    const work = arriving * weight;
    const total = work + s.queue / dt;
    const done = Math.min(total, cap);
    const maxQueue = cap * waitOf(n);
    const backlog = (total - done) * dt;
    const lost = Math.max(0, backlog - maxQueue) / dt;
    s.queue = Math.min(backlog, maxQueue);
    s.util = cap ? work / cap : 0;
    s.dropped = lost / weight;
    s.ok = work > 0 ? clamp(1 - lost / work, 0, 1) : 1;

    // Sakasegawa's approximation for waiting time in an M/M/c queue.
    const slots = Math.max(1, (cap * base) / 1000);
    const rho = Math.min(s.util, 0.99);
    const patience = waitOf(n) * 1000;
    const wait = Math.min(patience, (base * Math.pow(rho, Math.sqrt(2 * (slots + 1)))) / (slots * (1 - rho)));
    const stuck = (s.queue / cap) * 1000;
    s.p50 = base + wait * 0.7 + stuck;
    s.p99 = base * 2.5 + Math.min(patience, wait * 4.6) + stuck + s.cold * rules.coldStart;

    const pass = work > 0 ? Math.min(1, done / work) : 0;
    const o: Flow = {
      s: f.s * admitted[id] * pass,
      r: f.r * admitted[id] * pass,
      w: f.w * admitted[id] * pass,
      x: f.x * admitted[id] * pass * (n.kind === "waf" ? n.leak ?? JUNK_LEAK : 1),
    };
    const all = o.s + o.r + o.w + o.x;
    for (const m of of(id, "monitor")) send(id, m.id, "w", all);

    if (n.kind === "cdn") {
      const miss = o.s * (1 - hitOf(n));
      const blobs = of(id, "blob");
      const origin = nextHops(n);
      spread(id, blobs.length ? blobs : origin, "s", miss);
      spread(id, origin, "r", o.r);
      spread(id, origin, "w", o.w);
      spread(id, origin, "x", o.x);
    } else if (PASS.includes(n.kind)) {
      const { files, dynamic } = split(nextHops(n));
      spread(id, files, "s", o.s);
      for (const c of ["r", "w", "x"] as const) spread(id, dynamic, c, o[c]);
      for (const a of of(id, "auth")) send(id, a.id, "r", o.r + o.w + o.x);
    } else if (COMPUTE.includes(n.kind)) {
      spread(id, of(id, "blob"), "s", o.s);
      for (const a of of(id, "auth")) send(id, a.id, "r", o.r + o.w + o.x);
      const index = of(id, "search");
      const searched = index.length ? o.r * shareOf(index[0]) : 0;
      for (const d of index) send(id, d.id, "r", (searched / index.length) * gate(id, d));
      const reads = o.r - searched;
      const caches = of(id, "cache");
      const miss = missOf(caches);
      spread(id, alive(caches), "r", reads);
      // Junk asks for things that don't exist, so a cache never has them.
      spread(id, readStores(id), "r", reads * miss + o.x);
      // A cached answer is one the model doesn't have to produce again.
      for (const d of of(id, "model", "vector")) send(id, d.id, "r", o.r * miss * shareOf(d) * gate(id, d));
      const mode = alive(caches)[0]?.mode;
      const buffered = of(id, "queue");
      const logs = of(id, "stream");
      const stores = writeStores(id);
      if (buffered.length) spread(id, buffered, "w", o.w);
      else if (mode === "behind") { spread(id, alive(caches), "w", o.w); spread(id, stores, "w", o.w * COALESCE); }
      else { if (mode === "through") spread(id, alive(caches), "w", o.w); spread(id, stores, "w", o.w); }
      for (const l of logs) send(id, l.id, "w", o.w);
      for (const d of of(id, "coord", "warehouse", "push")) send(id, d.id, "w", o.w);
      for (const d of of(id, "external", "agent")) send(id, d.id, "w", o.w * shareOf(d) * gate(id, d));
      for (const dep of of(id, "service", "fn", "lb", "gateway")) {
        send(id, dep.id, "r", o.r * gate(id, dep));
        send(id, dep.id, "w", o.w * gate(id, dep));
      }
    } else if (n.kind === "worker") {
      const made = o.w * (n.fanout ?? 1);
      spread(id, writeStores(id), "w", made);
      spread(id, of(id, "queue"), "w", made);
      for (const d of of(id, "cache", "blob", "search", "warehouse", "push", "stream", "vector")) send(id, d.id, "w", made);
      for (const d of of(id, "external", "model")) send(id, d.id, "w", made * shareOf(d));
      for (const d of of(id, "coord")) send(id, d.id, "w", o.w);
    } else if (n.kind === "agent") {
      const tasks = o.r + o.w, work = workOf(loopOf(n));
      const again = (ok: number) => (n.resume ? 1 + (1 - ok) + (1 - ok) ** 2 : 1);
      const brains = alive(of(id, "model", "router"));
      const calls = tasks * work.calls * again(brains.length ? answers(brains) : 1);
      spread(id, brains, "r", calls);
      for (const b of brains) heavy[b.id] = (heavy[b.id] ?? 0) + (calls / brains.length) * (work.heavy - 1);
      const kit = of(id, "tools");
      spread(id, kit, "r", tasks * work.tools * (kit.length ? again(answers(kit)) : 1));
      spread(id, alive(of(id, "guard")), "r", tasks * (1 + work.tools));
      spread(id, alive(of(id, "memory")), "r", tasks * work.calls);
      spread(id, alive(of(id, "vector")), "r", tasks);
      for (const p of of(id, "human")) send(id, p.id, "r", (tasks * shareOf(p)) / of(id, "human").length);
      const parts = tasks * (n.fanout ?? 1);
      spread(id, alive(of(id, "agent")), "w", parts);
      spread(id, of(id, "queue"), "w", parts);
      spread(id, writeStores(id), "w", tasks);
      for (const d of of(id, "stream", "cache", "blob", "push")) send(id, d.id, "w", tasks);
    } else if (n.kind === "router") {
      const { small, large, share } = tiers(id);
      for (const [group, part] of [[small, share], [large, 1 - share]] as const) {
        spread(id, group, "r", all * part);
        for (const m of group) heavy[m.id] = (heavy[m.id] ?? 0) + ((heavy[id] ?? 0) * pass * part) / group.length;
      }
    } else if (n.kind === "tools") {
      spread(id, of(id, "db", "nosql", "replica", "search", "blob", "warehouse", "external", "service", "fn"), "r", all);
    } else if (n.kind === "db" || n.kind === "nosql") {
      for (const rep of alive(of(id, "replica"))) send(id, rep.id, "w", o.w);
      for (const l of of(id, "stream")) send(id, l.id, "w", o.w);
    }
  }

  // Backward pass: what a request of each class experiences from a node down.
  const paths: Record<string, Record<Good, Path>> = {};
  const via = (own: NodeState, extra: Path): Path => join({ ok: own.ok, p50: own.p50, p99: own.p99, deg: 0 }, extra);
  /** The path through a dependency, including the trip to reach it. */
  const reach = (from: string, to: SimNode, c: Good): Path => {
    const p = paths[to.id][c], far = hop(from, to.id);
    return far && p.ok > 0 ? { ...p, p50: p.p50 + far, p99: p.p99 + far * 1.5 } : p;
  };
  const average = (from: string, ns: SimNode[], c: Good): Path => {
    if (!ns.length) return DEAD;
    const w = weights(from, ns);
    const ps = ns.map((x) => reach(from, x, c));
    const good = ps.filter((p) => p.ok > 0);
    const sum = (f: (p: Path) => number) => ps.reduce((a, p, i) => a + (p.ok > 0 ? f(p) * w[i] : 0), 0);
    const share = sum(() => 1) || 1;
    return {
      ok: ps.reduce((a, p, i) => a + p.ok * w[i], 0),
      p50: sum((p) => p.p50) / share,
      p99: Math.max(0, ...good.map((p) => p.p99)),
      deg: sum((p) => p.deg) / share,
    };
  };
  /** A dependency used by `share` of requests. A breaker swaps its failures for a reduced answer. */
  const partly = (id: string, d: SimNode, c: Good, share: number): Path => {
    const p = reach(id, d, c);
    if (!byId.get(id)!.breaker) return { ok: 1 - share + share * p.ok, p50: share * p.p50, p99: share > 0.01 ? p.p99 : 0, deg: share * p.deg };
    const tripped = st[id].open[d.id] > 0;
    return {
      ok: 1,
      p50: tripped ? 0 : share * p.p50,
      p99: tripped || share <= 0.01 ? 0 : Math.min(p.p99, rules.breakerSlow),
      deg: share * (tripped ? 1 : 1 - p.ok * (1 - p.deg)),
    };
  };
  const chain = (ps: Path[]) => ps.reduce(join, FREE);

  /** Agents that this one hands work to, directly or through a queue. */
  const helpers = (id: string) => [...of(id, "agent"), ...of(id, "queue", "stream").flatMap((q) => of(q.id, "agent"))];
  /** Follows a task round the loop: how long it takes, whether it finishes, and whether it's right. */
  const runAgent = (n: SimNode): Path => {
    const id = n.id, s = st[id], loop = loopOf(n), work = workOf(loop);
    const tried = (ok: number) => (n.resume ? 1 - (1 - ok) ** TRIES : ok);
    const brains = alive(of(id, "model", "router")), kit = of(id, "tools"), checks = of(id, "guard"), people = of(id, "human");
    const mind = average(id, brains, "r");
    const tool = kit.length ? average(id, kit, "r") : FREE;
    const guard = checks.length ? average(id, alive(checks), "r") : FREE;
    const person = people.length ? average(id, people, "r") : FREE;
    const notes = average(id, alive(of(id, "memory")), "r"), docs = average(id, alive(of(id, "vector")), "r");
    const reviewed = people.length ? shareOf(people[0]) : 0;
    let small = 0;
    for (const b of brains) small += (b.kind === "router" ? tiers(b.id).share : b.tier === "small" ? 1 : 0) / brains.length;
    const q = qualityOf({
      ...loop, small, routed: brains.some((b) => b.kind === "router"), grounded: kit.length > 0 || alive(of(id, "vector")).length > 0, toolOk: tried(tool.ok),
      acts: kit.some((k) => !k.readonly), guard: alive(checks).length > 0, human: reviewed * person.ok,
    });
    const wait = (p: Path) => (p.ok > 0 ? p.p50 : 0);
    const seconds = (work.calls * (wait(mind) + wait(notes)) + work.tools * wait(tool) + (checks.length ? (1 + work.tools) * wait(guard) : 0) + wait(docs) + reviewed * wait(person)) / 1000;
    const kept = s.ok * tried(mind.ok) ** work.calls * tried(guard.ok) ** (1 + work.tools) * (1 - reviewed + reviewed * person.ok);
    const me: AgentState = { tasks: s.in, correct: kept * q.correct, lost: 1 - kept, harm: kept * q.harm, step: q.step, seconds, calls: work.calls, tokens: work.tokens };
    const team = helpers(id).map((h) => st[h.id].agent).filter((a) => a !== undefined);
    if (team.length) {
      // Every part has to come back right. They run side by side, so the slowest sets the pace.
      const parts = n.fanout ?? 1, mean = (f: (a: AgentState) => number) => team.reduce((t, a) => t + f(a), 0) / team.length;
      me.correct *= mean((a) => a.correct) ** parts;
      me.lost = 1 - (1 - me.lost) * mean((a) => 1 - a.lost) ** parts;
      me.harm = 1 - (1 - me.harm) * mean((a) => 1 - a.harm) ** parts;
      me.seconds += Math.max(...team.map((a) => a.seconds));
      me.calls += parts * mean((a) => a.calls);
      me.tokens += parts * mean((a) => a.tokens);
    }
    // Time spent in the queue before anyone starts on it.
    const inbox = g.edges.filter((e) => e.to === id && (byId.get(e.from)!.kind === "queue" || byId.get(e.from)!.kind === "stream"));
    me.seconds += Math.max(0, ...inbox.map((e) => (byId.get(e.from)!.kind === "queue" ? st[e.from].queue : st[e.from].lag[id] ?? 0) / Math.max(s.in, 0.01)));
    s.agent = me;
    // The unluckiest tasks take about three times the steps, unless a limit stops them.
    const longest = Math.min(3, Math.max(1, (n.maxSteps ?? Infinity) / loop.steps));
    const direct = of(id, "agent").length ? average(id, alive(of(id, "agent")), "w") : FREE;
    return { ok: kept * direct.ok ** (n.fanout ?? 1), p50: s.p50 + seconds * 1000 + direct.p50, p99: s.p99 + seconds * 1000 * longest + (reviewed > 0.01 ? person.p99 : 0) + direct.p99, deg: 0 };
  };

  for (const id of [...order].reverse()) {
    const n = byId.get(id)!;
    const s = st[id];
    if (n.dead) {
      paths[id] = { s: DEAD, r: DEAD, w: DEAD };
    } else if (n.kind === "client") {
      const { files, dynamic } = split(of(id, "cdn", ...ORIGIN));
      paths[id] = { s: average(id, files, "s"), r: average(id, dynamic, "r"), w: average(id, dynamic, "w") };
    } else if (n.kind === "cdn") {
      const hit = hitOf(n);
      const blobs = of(id, "blob");
      const origin = nextHops(n);
      const m = average(id, blobs.length ? blobs : origin, "s");
      paths[id] = {
        s: via(s, { ok: hit + (1 - hit) * m.ok, p50: (1 - hit) * m.p50, p99: hit < 0.99 ? m.p99 : 0, deg: 0 }),
        r: via(s, average(id, origin, "r")),
        w: via(s, average(id, origin, "w")),
      };
    } else if (PASS.includes(n.kind)) {
      const { files, dynamic } = split(nextHops(n));
      const check = chain(of(id, "auth").map((a) => reach(id, a, "r")));
      // Throttled requests get a fast, deliberate 429, so they are not counted as errors.
      paths[id] = {
        s: via(s, average(id, files, "s")),
        r: via(s, join(check, average(id, dynamic, "r"))),
        w: via(s, join(check, average(id, dynamic, "w"))),
      };
    } else if (COMPUTE.includes(n.kind)) {
      const check = chain(of(id, "auth").map((a) => reach(id, a, "r")));
      const deps = (c: Good) => chain(of(id, "service", "fn", "lb", "gateway").map((d) => partly(id, d, c, 1)));
      const caches = of(id, "cache");
      const live = alive(caches);
      const stores = readStores(id);
      const miss = missOf(caches);
      const store = stores.length ? average(id, stores, "r") : caches.length ? DEAD : FREE;
      const look = live.map((c) => reach(id, c, "r"));
      let read: Path = {
        ok: 1 - miss + miss * store.ok,
        p50: Math.max(0, ...look.map((c) => c.p50)) + miss * store.p50,
        p99: Math.max(0, ...look.map((c) => c.p99)) + (miss > 0.01 ? store.p99 : 0),
        deg: miss * store.deg,
      };
      const index = of(id, "search");
      if (index.length) {
        const share = shareOf(index[0]);
        const qs = index.map((d) => partly(id, d, "r", 1));
        const q = { ok: qs.reduce((a, p) => a + p.ok, 0) / qs.length, p50: qs[0].p50, p99: Math.max(...qs.map((p) => p.p99)), deg: qs.reduce((a, p) => a + p.deg, 0) / qs.length };
        read = {
          ok: read.ok * (1 - share) + q.ok * share,
          p50: read.p50 * (1 - share) + q.p50 * share,
          p99: Math.max(read.p99, share > 0.01 ? q.p99 : 0),
          deg: read.deg * (1 - share) + q.deg * share,
        };
      }
      const smart = chain(of(id, "vector", "model").map((d) => partly(id, d, "r", miss * shareOf(d))));
      const queues = of(id, "queue");
      const primaries = writeStores(id);
      const saved = queues.length ? average(id, queues, "w")
        : behind(live) ? average(id, live, "w")
        : primaries.length ? average(id, primaries, "w") : FREE;
      const extra = chain([
        ...(live[0]?.mode === "through" && !queues.length ? [average(id, live, "w")] : []),
        ...of(id, "coord").map((d) => reach(id, d, "w")),
        // Publishing an event is part of the request only when nothing else stores it.
        ...(queues.length || primaries.length ? [] : of(id, "stream").map((d) => reach(id, d, "w"))),
        ...of(id, "external", "agent").map((d) => partly(id, d, "w", shareOf(d))),
      ]);
      const blobs = of(id, "blob");
      paths[id] = {
        s: via(s, blobs.length ? average(id, blobs, "s") : FREE),
        r: via(s, chain([check, read, smart, deps("r")])),
        w: via(s, chain([check, saved, extra, deps("w")])),
      };
    } else if (n.kind === "agent") {
      const p = runAgent(n);
      paths[id] = { s: p, r: p, w: p };
    } else if (n.kind === "router") {
      const { small, large, share } = tiers(id);
      const a = average(id, small, "r"), b = average(id, large, "r");
      const p = via(s, { ok: share * a.ok + (1 - share) * b.ok, p50: share * a.p50 + (1 - share) * b.p50, p99: Math.max(a.p99, b.p99), deg: 0 });
      paths[id] = { s: p, r: p, w: p };
    } else if (n.kind === "tools") {
      const behindIt = of(id, "db", "nosql", "replica", "search", "blob", "warehouse", "external", "service", "fn");
      const p = via(s, behindIt.length ? average(id, behindIt, "r") : FREE);
      paths[id] = { s: p, r: p, w: p };
    } else {
      const own = via(s, FREE);
      let write = own;
      const reps = of(id, "replica");
      // Synchronous replication: the fastest replica sets the pace, and losing them all stops writes.
      if (n.sync && reps.length) {
        const ps = alive(reps).map((x) => reach(id, x, "w")).sort((a, b) => a.p50 - b.p50);
        write = join(own, ps[0] ?? DEAD);
      }
      paths[id] = { s: own, r: own, w: write };
    }
    s.path = Math.min(paths[id].r.ok, paths[id].w.ok);
  }

  const clients = g.nodes.filter((n) => n.kind === "client");
  const blended = GOOD.map((c) => {
    const ps = clients.map((n) => paths[n.id][c]);
    const up = ps.filter((p) => p.ok > 0);
    const mean = (f: (p: Path) => number, of: Path[]) => of.reduce((a, p) => a + f(p), 0) / (of.length || 1);
    return { share: mix[c], ok: mean((p) => p.ok, ps), p50: mean((p) => p.p50, up), p99: Math.max(0, ...up.map((p) => p.p99)), deg: mean((p) => p.deg, up) };
  });
  const ok = blended.reduce((a, b) => a + b.share * b.ok, 0);
  const served = blended.filter((b) => b.share > 0 && b.ok > 0);
  const p50 = served.reduce((a, b) => a + b.share * b.p50, 0) / (served.reduce((a, b) => a + b.share, 0) || 1);
  let tail = 0;
  let p99 = 0;
  for (const b of [...served].sort((x, y) => y.p99 - x.p99)) {
    tail += b.share;
    p99 = b.p99;
    if (tail >= 0.01) break;
  }

  const cost = g.nodes.reduce((a, n) => a + nodeCost(n, st[n.id]), 0);
  /** The agents that receive tasks first speak for the ones they hand work to. */
  function summary(): AgentMetrics | undefined {
    const inner = new Set(g.nodes.filter((n) => n.kind === "agent").flatMap((n) => helpers(n.id).map((h) => h.id)));
    const front = g.nodes.filter((n) => n.kind === "agent" && !n.dead && !inner.has(n.id) && st[n.id].agent && st[n.id].in > 0.001).map((n) => st[n.id].agent!);
    const tasks = front.reduce((a, x) => a + x.tasks, 0);
    if (!tasks) return undefined;
    const mean = (k: keyof AgentState) => front.reduce((a, x) => a + x[k] * x.tasks, 0) / tasks;
    const brains = g.nodes.filter((n) => ["model", "vector"].includes(n.kind) && g.edges.some((e) => e.to === n.id && AGENTIC.includes(byId.get(e.from)!.kind)));
    const bill = [...g.nodes.filter((n) => AGENTIC.includes(n.kind)), ...brains].reduce((a, n) => a + nodeCost(n, st[n.id]), 0);
    const correct = mean("correct");
    return { tasks, correct, lost: mean("lost"), harm: mean("harm"), step: mean("step"), seconds: mean("seconds"), calls: mean("calls"), tokens: mean("tokens"), each: bill / Math.max(tasks * correct * 2_628_000, 1) };
  }
  const work = summary();
  const metrics: Metrics = {
    offered,
    goodput: Math.max(0, offered - throttled) * ok,
    errorRate: clamp(1 - ok, 0, 1),
    throttled: offered ? throttled / offered : 0,
    degraded: served.reduce((a, b) => a + b.share * b.deg, 0),
    p50,
    p99,
    cost,
    ...(work && { agents: work }),
  };
  return { t: prev.t + dt, nodes: st, flow, metrics };
}

/** Runs a design for a while and returns the final state. */
export function settle(g: Graph, traffic: Traffic, seconds = 20, dt = 0.1): SimState {
  let s = initSim(g);
  for (let i = 0; i < seconds / dt; i++) s = step(g, traffic, s, dt);
  return s;
}
