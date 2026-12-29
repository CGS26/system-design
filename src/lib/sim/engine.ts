import { KINDS, nodeCapacity } from "./kinds";
import type { Graph, Kind, Metrics, NodeState, SimNode, SimState, Traffic } from "./types";

/**
 * A fluid-flow model: traffic is a rate, not individual requests. Each tick
 * pushes rates forward through the graph, then folds success and latency back
 * from the leaves to the client. It is deterministic, so the same design always
 * gets the same result.
 */

type Cls = "s" | "r" | "w";
type Flow = Record<Cls, number>;
interface Path { ok: number; p50: number; p99: number }

const CLS: Cls[] = ["s", "r", "w"];
const MAX_WAIT = 1; // seconds a request will sit in a node's queue before timing out
const SEARCH_SHARE = 0.2;
const WRITE_COST = 2; // a database write costs this many reads
const WARM_SECONDS = 8;
const DEAD: Path = { ok: 0, p50: 0, p99: 0 };
const FREE: Path = { ok: 1, p50: 0, p99: 0 };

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
  return { in: 0, util: 0, queue: 0, dropped: 0, ok: n.dead ? 0 : 1, instances: n.instances, p50: 0, p99: 0, warm: 1, scaleClock: 0 };
}

export function initSim(g: Graph): SimState {
  return {
    t: 0,
    nodes: Object.fromEntries(g.nodes.map((n) => [n.id, freshNode(n)])),
    flow: {},
    metrics: { offered: 0, goodput: 0, errorRate: 0, throttled: 0, p50: 0, p99: 0, cost: 0 },
  };
}

export function step(g: Graph, traffic: Traffic, prev: SimState, dt = 0.1): SimState {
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
    st[n.id] = p ? { ...p, instances: n.autoscale ? Math.max(p.instances, n.instances) : n.instances } : freshNode(n);
  }

  const flow: Record<string, number> = {};
  const inflow: Record<string, Flow> = Object.fromEntries(g.nodes.map((n) => [n.id, { s: 0, r: 0, w: 0 }]));
  const send = (from: string, to: string, c: Cls, rate: number) => {
    if (rate <= 0) return;
    inflow[to][c] += rate;
    const k = `${from}>${to}`;
    flow[k] = (flow[k] ?? 0) + rate;
  };
  const spread = (from: string, to: SimNode[], c: Cls, rate: number) => {
    for (const t of to) send(from, t.id, c, rate / to.length);
  };
  /** Hit ratio a cache delivers right now, allowing for warm-up and overload. */
  const hitOf = (c: SimNode) => (c.dead ? 0 : (c.hit ?? 0) * st[c.id].warm * (prev.nodes[c.id]?.ok ?? 1));
  const missOf = (caches: SimNode[]) =>
    caches.length ? 1 - caches.reduce((a, c) => a + hitOf(c), 0) / caches.length : 1;
  /** Where a write aimed at a primary lands, following failover to a replica. */
  const primaryOf = (db: SimNode) => (db.dead ? alive(of(db.id, "replica"))[0] ?? db : db);
  const readStores = (id: string) => {
    const reps = alive(of(id, "replica"));
    return reps.length ? reps : of(id, "db").map(primaryOf);
  };

  const errPrev = prev.metrics.errorRate;
  const offered = traffic.rps * (1 + traffic.retries * errPrev);
  const mix: Flow = {
    s: traffic.read * traffic.static,
    r: traffic.read * (1 - traffic.static),
    w: 1 - traffic.read,
  };
  const order = topoOrder(g);
  let throttled = 0;
  const admitted: Record<string, number> = {};

  for (const id of order) {
    const n = byId.get(id)!;
    const s = st[id];
    const f = inflow[id];

    if (n.kind === "client") {
      const clients = g.nodes.filter((x) => x.kind === "client").length;
      const edge = of(id, "cdn");
      const rest = of(id, "lb", "gateway", "service");
      const total = offered / clients;
      spread(id, edge.length ? edge : rest, "s", total * mix.s);
      spread(id, rest.length ? rest : edge, "r", total * mix.r);
      spread(id, rest.length ? rest : edge, "w", total * mix.w);
      s.in = total;
      continue;
    }

    let arriving = f.s + f.r + f.w;
    s.in = arriving;
    if (n.dead) {
      Object.assign(s, { util: 0, queue: 0, dropped: arriving, ok: 0, warm: 0, p50: 0, p99: 0 });
      continue;
    }
    s.warm = clamp(s.warm + dt / WARM_SECONDS, 0, 1);

    admitted[id] = 1;
    if (n.kind === "gateway" && n.limit !== undefined && arriving > n.limit) {
      throttled += arriving - n.limit;
      admitted[id] = n.limit / arriving;
      arriving = n.limit;
    }

    // Autoscaling moves toward 60% utilisation, up quickly and down slowly.
    if (n.autoscale) {
      const want = clamp(Math.ceil(arriving / (KINDS[n.kind].capacity * 0.6)), n.instances, KINDS[n.kind].max);
      if (want === s.instances) s.scaleClock = 0;
      else {
        s.scaleClock += dt;
        if (s.scaleClock >= (want > s.instances ? 3 : 10)) {
          s.instances = want;
          s.scaleClock = 0;
        }
      }
    }

    const isStore = n.kind === "db" || n.kind === "replica";
    const cap = nodeCapacity(n, s.instances);
    const { base } = KINDS[n.kind];

    if (n.kind === "queue") {
      const workers = alive(of(id, "worker"));
      const drain = workers.reduce((a, w) => a + nodeCapacity(w, st[w.id].instances), 0);
      const accepted = Math.min(arriving, cap);
      const available = s.queue / dt + accepted;
      const out = Math.min(available, drain);
      s.queue = Math.max(0, (available - out) * dt);
      s.dropped = arriving - accepted;
      s.ok = arriving > 0 ? accepted / arriving : 1;
      s.util = arriving / cap;
      s.p50 = base;
      s.p99 = base * 2.5;
      for (const w of workers) send(id, w.id, "w", drain ? (out * nodeCapacity(w, st[w.id].instances)) / drain : 0);
      continue;
    }

    // Reads are shared between copies of a replica, but every copy applies every write.
    const writeCost = WRITE_COST * (n.kind === "replica" ? s.instances : 1);
    const weight = isStore && arriving > 0 ? (f.s + f.r + f.w * writeCost) / arriving : 1;
    const work = arriving * weight;
    const total = work + s.queue / dt;
    const done = Math.min(total, cap);
    const maxQueue = cap * MAX_WAIT;
    const backlog = (total - done) * dt;
    const lost = Math.max(0, backlog - maxQueue) / dt;
    s.queue = Math.min(backlog, maxQueue);
    s.util = cap ? work / cap : 0;
    s.dropped = lost / weight;
    s.ok = work > 0 ? clamp(1 - lost / work, 0, 1) : 1;

    // Sakasegawa's approximation for waiting time in an M/M/c queue.
    const slots = Math.max(1, (cap * base) / 1000);
    const rho = Math.min(s.util, 0.99);
    const wait = (base * Math.pow(rho, Math.sqrt(2 * (slots + 1)))) / (slots * (1 - rho));
    const stuck = (s.queue / cap) * 1000;
    s.p50 = base + wait * 0.7 + stuck;
    s.p99 = base * 2.5 + wait * 4.6 + stuck;

    const pass = work > 0 ? Math.min(1, done / work) : 0;
    const o: Flow = {
      s: f.s * admitted[id] * pass,
      r: f.r * admitted[id] * pass,
      w: f.w * admitted[id] * pass,
    };

    if (n.kind === "cdn") {
      const miss = o.s * (1 - hitOf(n));
      const blobs = of(id, "blob");
      const origin = alive(of(id, "lb", "gateway", "service"));
      spread(id, blobs.length ? blobs : origin, "s", miss);
      spread(id, origin, "r", o.r);
      spread(id, origin, "w", o.w);
    } else if (n.kind === "lb" || n.kind === "gateway") {
      const targets = alive(of(id, "service", "gateway", "lb"));
      for (const c of CLS) spread(id, targets, c, o[c]);
    } else if (n.kind === "service") {
      spread(id, of(id, "blob"), "s", o.s);
      const index = of(id, "search");
      const reads = index.length ? o.r * (1 - SEARCH_SHARE) : o.r;
      spread(id, index, "r", o.r - reads);
      const caches = of(id, "cache");
      spread(id, alive(caches), "r", reads);
      spread(id, readStores(id), "r", reads * missOf(caches));
      const queues = of(id, "queue");
      spread(id, queues.length ? queues : of(id, "db").map(primaryOf), "w", o.w);
      for (const dep of of(id, "service", "lb")) {
        send(id, dep.id, "r", o.r);
        send(id, dep.id, "w", o.w);
      }
    } else if (n.kind === "worker") {
      spread(id, of(id, "db").map(primaryOf), "w", o.w);
      for (const dep of of(id, "cache", "blob", "search")) send(id, dep.id, "w", o.w);
    } else if (n.kind === "db") {
      for (const rep of alive(of(id, "replica"))) send(id, rep.id, "w", o.w);
    }
  }

  // Backward pass: what a request of each class experiences from a node down.
  const paths: Record<string, Record<Cls, Path>> = {};
  const via = (own: NodeState, extra: Path, gate = 1): Path => ({
    ok: gate * own.ok * extra.ok,
    p50: own.p50 + extra.p50,
    p99: own.p99 + extra.p99,
  });
  const average = (ns: SimNode[], c: Cls): Path => {
    if (!ns.length) return DEAD;
    const ps = ns.map((x) => paths[x.id][c]);
    const good = ps.filter((p) => p.ok > 0);
    return {
      ok: ps.reduce((a, p) => a + p.ok, 0) / ps.length,
      p50: good.reduce((a, p) => a + p.p50, 0) / (good.length || 1),
      p99: Math.max(0, ...good.map((p) => p.p99)),
    };
  };

  for (const id of [...order].reverse()) {
    const n = byId.get(id)!;
    const s = st[id];
    if (n.dead) {
      paths[id] = { s: DEAD, r: DEAD, w: DEAD };
      continue;
    }
    if (n.kind === "client") {
      const edge = of(id, "cdn");
      const rest = of(id, "lb", "gateway", "service");
      paths[id] = {
        s: average(edge.length ? edge : rest, "s"),
        r: average(rest.length ? rest : edge, "r"),
        w: average(rest.length ? rest : edge, "w"),
      };
    } else if (n.kind === "cdn") {
      const hit = hitOf(n);
      const blobs = of(id, "blob");
      const origin = alive(of(id, "lb", "gateway", "service"));
      const m = average(blobs.length ? blobs : origin, "s");
      paths[id] = {
        s: via(s, { ok: hit + (1 - hit) * m.ok, p50: (1 - hit) * m.p50, p99: hit < 0.99 ? m.p99 : 0 }),
        r: via(s, average(origin, "r")),
        w: via(s, average(origin, "w")),
      };
    } else if (n.kind === "lb" || n.kind === "gateway") {
      const targets = alive(of(id, "service", "gateway", "lb"));
      // Throttled requests get a fast, deliberate 429, so they are not counted as errors.
      paths[id] = {
        s: via(s, average(targets, "s")),
        r: via(s, average(targets, "r")),
        w: via(s, average(targets, "w")),
      };
    } else if (n.kind === "service") {
      const deps = of(id, "service", "lb");
      const depPath = (c: Cls): Path =>
        deps.reduce<Path>((a, d) => {
          const p = paths[d.id][c];
          return { ok: a.ok * p.ok, p50: a.p50 + p.p50, p99: a.p99 + p.p99 };
        }, FREE);
      const caches = of(id, "cache");
      const stores = readStores(id);
      const live = alive(caches);
      const miss = missOf(caches);
      const store = stores.length ? average(stores, "r") : caches.length ? DEAD : FREE;
      const look = live.length ? Math.max(...live.map((c) => st[c.id].p50)) : 0;
      const look99 = live.length ? Math.max(...live.map((c) => st[c.id].p99)) : 0;
      let read: Path = {
        ok: 1 - miss + miss * store.ok,
        p50: look + miss * store.p50,
        p99: look99 + (miss > 0.01 ? store.p99 : 0),
      };
      const index = of(id, "search");
      if (index.length) {
        const q = average(index, "r");
        read = {
          ok: read.ok * (1 - SEARCH_SHARE) + q.ok * SEARCH_SHARE,
          p50: read.p50 * (1 - SEARCH_SHARE) + q.p50 * SEARCH_SHARE,
          p99: Math.max(read.p99, q.p99),
        };
      }
      const queues = of(id, "queue");
      const primaries = of(id, "db").map(primaryOf);
      const write = queues.length ? average(queues, "w") : primaries.length ? average(primaries, "w") : FREE;
      const blobs = of(id, "blob");
      const join = (a: Path, b: Path): Path => ({ ok: a.ok * b.ok, p50: a.p50 + b.p50, p99: a.p99 + b.p99 });
      paths[id] = {
        s: via(s, blobs.length ? average(blobs, "s") : FREE),
        r: via(s, join(read, depPath("r"))),
        w: via(s, join(write, depPath("w"))),
      };
    } else {
      const own = via(s, FREE);
      paths[id] = { s: own, r: own, w: own };
    }
  }

  const clients = g.nodes.filter((n) => n.kind === "client");
  const blended = CLS.map((c) => ({ share: mix[c], ...(clients.length ? average(clients, c) : DEAD) }));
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

  const cost = g.nodes.reduce((a, n) => a + KINDS[n.kind].cost * st[n.id].instances * (n.size ?? 1), 0);
  const metrics: Metrics = {
    offered,
    goodput: Math.max(0, offered - throttled) * ok,
    errorRate: clamp(1 - ok, 0, 1),
    throttled: offered ? throttled / offered : 0,
    p50,
    p99,
    cost,
  };
  return { t: prev.t + dt, nodes: st, flow, metrics };
}

/** Runs a design for a while and returns the final state. */
export function settle(g: Graph, traffic: Traffic, seconds = 20, dt = 0.1): SimState {
  let s = initSim(g);
  for (let i = 0; i < seconds / dt; i++) s = step(g, traffic, s, dt);
  return s;
}
