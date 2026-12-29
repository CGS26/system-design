import { KINDS, edgeProblem, makeNode } from "./kinds";
import { RISKY } from "./agents";
import type { Graph, Kind, SimEdge, SimNode, SimState } from "./types";
import type { Finding } from "./diagnose";

/** What people reach for most, in the order a first design needs them. */
export const COMMON: readonly Kind[] = ["lb", "service", "cache", "db", "cdn", "replica", "queue", "worker"];
/** The same for a design with agents in it. */
export const COMMON_AGENTS: readonly Kind[] = ["agent", "model", "tools", "memory", "guard", "human", "router", "queue", "db"];
/** The likeliest next part after each kind. The rest of what it can reach comes after these. */
const NEXT: Partial<Record<Kind, Kind[]>> = {
  client: ["cdn", "lb", "gateway", "service"], cdn: ["lb", "blob", "service"], lb: ["service", "fn"], gateway: ["service", "lb", "auth"],
  service: ["cache", "db", "queue", "nosql", "search"], db: ["replica", "stream"], queue: ["worker"], stream: ["worker", "warehouse"], worker: ["db", "push", "blob"], dns: ["cdn", "lb"], fn: ["db", "nosql", "queue"], scheduler: ["queue"],
  agent: ["model", "tools", "memory", "guard", "human"], router: ["model"], tools: ["db", "external", "search"],
};
export function nextKinds(kind: Kind): { likely: Kind[]; rest: Kind[] } {
  const all = KINDS[kind].to, likely = (NEXT[kind] ?? all.slice(0, 4)).filter((k) => all.includes(k));
  return { likely, rest: all.filter((k) => !likely.includes(k)) };
}

/** Parts that sit in the path between users and code, outermost first. */
const FRONT: readonly Kind[] = ["dns", "waf", "cdn", "gateway", "lb"];
/** Who should call each kind, best choice first. */
const CALLERS: Partial<Record<Kind, Kind[]>> = {
  service: ["lb", "gateway", "socket", "cdn", "dns", "client"], fn: ["gateway", "lb", "queue", "client"], socket: ["lb", "client"], worker: ["queue", "stream"],
  replica: ["db"], blob: ["cdn", "service", "fn"], warehouse: ["stream", "worker"], push: ["worker"],
  agent: ["queue", "stream", "service", "fn"], tools: ["agent"], memory: ["agent"], guard: ["agent"], human: ["agent"], router: ["agent"],
  model: ["router", "agent", "service", "fn", "worker"], vector: ["agent", "service", "fn", "worker"],
};
const DEFAULT_CALLERS: Kind[] = ["service", "fn", "worker"];

export function freeId(g: Graph, kind: Kind): string {
  const stem = { client: "users", service: "app", blob: "files", worker: "workers", human: "approval", guard: "guardrail" }[kind as string] ?? kind;
  let i = 1;
  while (g.nodes.some((n) => n.id === (i === 1 ? stem : `${stem}-${i}`))) i++;
  return i === 1 ? stem : `${stem}-${i}`;
}
export function freeSpot(g: Graph, x: number, y: number, tall = false) {
  while (g.nodes.some((n) => Math.abs(n.x - x) < 155 && Math.abs(n.y - y) < 90)) { if (tall) x += 160; else y += 110; }
  return { x, y };
}

const targets = (g: Graph, id: string) => g.edges.filter((e) => e.from === id).map((e) => e.to);
/** Parts of the same kind that do the same job, such as three app servers behind one load balancer. */
export function peersOf(g: Graph, n: SimNode): SimNode[] {
  const callers = (id: string) => g.edges.filter((e) => e.to === id).map((e) => e.from).sort().join();
  const mine = callers(n.id);
  return g.nodes.filter((x) => x.kind === n.kind && (x.region ?? 0) === (n.region ?? 0) && callers(x.id) === mine);
}
function join(g: Graph, wanted: SimEdge[]): Graph {
  let next = g;
  for (const e of wanted) if (!edgeProblem(next, e.from, e.to)) next = { ...next, edges: [...next.edges, e] };
  return next;
}
/** Moves everything from this column onwards along by one, to make room. */
const shift = (g: Graph, from: number, tall: boolean): Graph => ({ ...g, nodes: g.nodes.map((n) => (tall ? (n.y >= from ? { ...n, y: n.y + 110 } : n) : n.x >= from ? { ...n, x: n.x + 200 } : n)) });

export interface Added { graph: Graph; id: string; wired: number }

/** Puts a new part between the users and whatever comes after it. Null when nothing there can accept it. */
function addInFront(g: Graph, kind: Kind, tall: boolean): Added | null {
  const rank = FRONT.indexOf(kind);
  let parents = g.nodes.filter((n) => n.kind === "client").map((n) => n.id);
  let links: SimEdge[] = [];
  for (let depth = 0; depth < 6; depth++) {
    links = g.edges.filter((e) => parents.includes(e.from) && g.nodes.find((n) => n.id === e.to)!.kind !== "blob");
    const kids = [...new Set(links.map((e) => e.to))].map((id) => g.nodes.find((n) => n.id === id)!);
    // Two of the same thing in a row help nobody.
    if (kids.some((k) => k.kind === kind)) return null;
    if (!kids.length || !kids.every((k) => FRONT.includes(k.kind) && FRONT.indexOf(k.kind) < rank)) break;
    parents = kids.map((k) => k.id);
  }
  if (!links.length) return null;
  const id = freeId(g, kind), kids = [...new Set(links.map((e) => e.to))], froms = [...new Set(links.map((e) => e.from))];
  const pos = (ids: string[], k: "x" | "y") => ids.map((i) => g.nodes.find((n) => n.id === i)![k]);
  const mid = (xs: number[]) => Math.round((Math.min(...xs) + Math.max(...xs)) / 20) * 10;
  const at = tall ? { x: mid(pos(kids, "x")), y: Math.min(...pos(kids, "y")) } : { x: Math.min(...pos(kids, "x")), y: mid(pos(kids, "y")) };
  const room = shift(g, tall ? at.y : at.x, tall);
  const cut: Graph = { ...room, nodes: [...room.nodes, makeNode(kind, id, at.x, at.y, kind === "gateway" ? { limit: 50_000, instances: 3 } : {})], edges: room.edges.filter((e) => !links.some((l) => l.from === e.from && l.to === e.to)) };
  const wanted = [...froms.map((from) => ({ from, to: id })), ...kids.map((to) => ({ from: id, to }))];
  const next = join(cut, wanted);
  return next.edges.length === cut.edges.length + wanted.length ? { graph: next, id, wired: wanted.length } : null;
}

/** Adds a part and connects it where an experienced designer most likely would. */
export function smartAdd(g: Graph, kind: Kind, tall = false): Added {
  if (FRONT.includes(kind)) { const front = addInFront(g, kind, tall); if (front) return front; }
  const id = freeId(g, kind);
  const pref = CALLERS[kind] ?? DEFAULT_CALLERS;
  const best = pref.flatMap((k) => g.nodes.filter((n) => n.kind === k))[0];
  const callers = kind === "client" || kind === "scheduler" || !best ? [] : peersOf(g, best);
  const twin = ["service", "worker", "fn", "client", "agent"].includes(kind) ? g.nodes.find((n) => n.kind === kind) : undefined;
  const last = callers.at(-1) ?? twin ?? g.nodes[0];
  const near = twin ?? last;
  const spot = twin || !callers.length ? freeSpot(g, near.x, near.y + (tall ? 0 : 110), tall)
    : tall ? freeSpot(g, callers[0].x, Math.max(...callers.map((c) => c.y)) + 110, true) : freeSpot(g, Math.max(...callers.map((c) => c.x)) + 200, callers[0].y);
  // Beside its primary, not behind it, so the wires from the app servers don't cross.
  if (kind === "replica" && best) Object.assign(spot, freeSpot(g, best.x + (tall ? 160 : 0), best.y + (tall ? 0 : 110), tall));
  let next: Graph = { ...g, nodes: [...g.nodes, makeNode(kind, id, spot.x, spot.y)] };
  const before = next.edges.length;
  next = join(next, callers.map((c) => ({ from: c.id, to: id })));
  if (twin) next = join(next, targets(g, twin.id).map((to) => ({ from: id, to })));
  // A router goes between the agents and the models they were calling.
  if (kind === "router") {
    const direct = next.edges.filter((e) => callers.some((c) => c.id === e.from) && next.nodes.find((n) => n.id === e.to)!.kind === "model");
    next = join({ ...next, edges: next.edges.filter((e) => !direct.includes(e)) }, direct.map((e) => ({ from: id, to: e.to })));
  }
  // A replica is only useful if the app servers read from it.
  if (kind === "replica" && best) next = join(next, g.edges.filter((e) => e.to === best.id).map((e) => ({ from: e.from, to: id })));
  if (kind === "scheduler") { const q = g.nodes.find((n) => n.kind === "queue") ?? g.nodes.find((n) => n.kind === "worker"); if (q) next = join(next, [{ from: id, to: q.id }]); }
  return { graph: next, id, wired: next.edges.length - before };
}

export interface Fix { label: string; graph: Graph }
const grow = (g: Graph, ids: string[], patch: (n: SimNode) => Partial<SimNode>): Graph => ({ ...g, nodes: g.nodes.map((n) => (ids.includes(n.id) ? { ...n, ...patch(n) } : n)) });

/** One sensible change that answers a finding, or null when the choice belongs to the designer. */
export function fixFor(g: Graph, f: Finding, s: SimState, tall = false): Fix | null {
  const added = (label: string, kind: Kind): Fix | null => { const a = smartAdd(g, kind, tall); return a.wired ? { label, graph: a.graph } : null; };
  if (f.fix) {
    const { label, set, add } = f.fix;
    if (!add) return { label, graph: grow(g, [f.node!], () => set!) };
    const a = addAfter(g, add, f.node!, null, tall);
    // Nobody can approve what they don't see: send every risky task, and enough people to read them.
    const people = add === "human" ? { share: RISKY, instances: Math.min(KINDS.human.max, Math.ceil(((s.nodes[f.node!]?.in ?? 0) * RISKY) / (KINDS.human.capacity * 0.7)) || 1) } : {};
    return a.wired ? { label, graph: grow(a.graph, [a.id], () => people) } : null;
  }
  if (!f.node) {
    if (f.lesson === "abuse") return added("Add a firewall", "waf");
    if (f.lesson === "cdn") return added("Add a CDN", "cdn");
    return null;
  }
  const n = g.nodes.find((x) => x.id === f.node), st = s.nodes[f.node];
  if (!n || !st || f.level === "good") return null;
  if (n.kind === "client") return targets(g, n.id).length ? null : added("Add an app server", "service");
  if (n.dead) return { label: "Bring it back", graph: grow(g, [n.id], () => ({ dead: false })) };
  if ((n.slow ?? 1) > 1) return { label: "Return to normal speed", graph: grow(g, [n.id], () => ({ slow: undefined })) };
  if ((n.kind === "queue" || n.kind === "stream") && !targets(g, n.id).length) return added("Add a worker", "worker");
  if (n.kind === "db" || n.kind === "replica") {
    const cached = g.nodes.some((x) => x.kind === "cache");
    if (n.kind === "db" && !cached && f.lesson === "caching") return added("Add a cache", "cache");
    if (n.kind === "db" && f.lesson === "replication" && !g.edges.some((e) => e.from === n.id)) return added("Add a read replica", "replica");
    const size = [2, 4, 8].find((x) => x > (n.size ?? 1) && ((n.size ?? 1) * st.util) / x < 0.75) ?? 8;
    // Every replica repeats every write, so more copies can't help until each one is big enough.
    if (size > (n.size ?? 1)) return { label: `Move to a ${size}× machine`, graph: grow(g, [n.id], () => ({ size })) };
    if (n.kind === "db") return null;
  }
  // Waiting messages mean the reader is short of hands, not the queue.
  const short = n.kind === "queue" ? g.nodes.find((x) => ["worker", "agent"].includes(x.kind) && targets(g, n.id).includes(x.id) && !x.dead) : n;
  if (!short || KINDS[short.kind].max <= 1 || short.kind === "model") return null;
  const team = peersOf(g, short).filter((x) => !x.dead);
  const load = Math.max(...team.map((x) => (s.nodes[x.id]?.instances ?? x.instances) * Math.max(s.nodes[x.id]?.util ?? 0, 0)));
  const want = Math.min(KINDS[short.kind].max, Math.max(short.instances + 1, Math.ceil(load / 0.65)));
  if (want <= short.instances) return null;
  return { label: team.length > 1 ? `Run ${want} copies of each` : `Run ${want} copies`, graph: grow(g, team.map((x) => x.id), () => ({ instances: want })) };
}

/** Folds identical advice about parts that do the same job into one line. */
export function fold(fs: Finding[]): (Finding & { also: number })[] {
  const out: (Finding & { also: number })[] = [];
  for (const f of fs) {
    const same = out.find((x) => x.detail === f.detail && x.level === f.level && x.lesson === f.lesson && x.node && f.node);
    if (same) same.also++; else out.push({ ...f, also: 0 });
  }
  return out;
}

/** Adds a part after a chosen one. Falls back to the usual place when that one can't call it. */
export function addAfter(g: Graph, kind: Kind, from: string, at: { x: number; y: number } | null, tall = false): Added {
  const src = g.nodes.find((n) => n.id === from)!;
  if (!KINDS[src.kind].to.includes(kind) || (FRONT.includes(kind) && targets(g, from).length)) return smartAdd(g, kind, tall);
  const id = freeId(g, kind);
  const spot = at ?? (tall ? freeSpot(g, src.x, src.y + 110, true) : freeSpot(g, src.x + 200, src.y));
  let next = join({ ...g, nodes: [...g.nodes, makeNode(kind, id, spot.x, spot.y)] }, [{ from, to: id }]);
  // One more server beside others takes on the same work they do.
  const twin = ["service", "worker", "fn", "agent"].includes(kind) && targets(g, from).map((t) => g.nodes.find((n) => n.id === t)!).find((n) => n.kind === kind);
  if (twin) next = join(next, targets(g, twin.id).map((to) => ({ from: id, to })));
  return { graph: next, id, wired: next.edges.length - g.edges.length };
}
