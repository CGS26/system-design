import { settle } from "./engine";
import { KINDS, nodeCost } from "./kinds";
import type { Graph, SimState, Traffic } from "./types";

const nameOf = (g: Graph, id: string) => g.nodes.find((n) => n.id === id)?.label || id;

export interface Loss { id: string; name: string; error: number; degraded: number }
/** Takes each component down in turn, in a healthy copy of the design. Worst first. */
export function breakEach(g: Graph, t: Traffic): Loss[] {
  const well: Graph = { ...g, nodes: g.nodes.map((n) => ({ ...n, dead: false })) };
  return well.nodes.filter((n) => n.kind !== "client").map((v) => {
    const m = settle({ ...well, nodes: well.nodes.map((n) => (n.id === v.id ? { ...n, dead: true } : n)) }, t, 14).metrics;
    return { id: v.id, name: nameOf(g, v.id), error: m.errorRate, degraded: m.degraded };
  }).sort((a, b) => b.error - a.error || b.degraded - a.degraded);
}

export interface Ceiling { rps: number; first: string | null; firstId: string | null; capped: boolean }
/** The most traffic the design serves with under 1% errors, and what gives way just above that. */
export function ceiling(g: Graph, t: Traffic): Ceiling {
  const MAX = 2_000_000;
  const run = (rps: number) => settle(g, { ...t, rps }, 40, 0.2); // long enough for a slow leak to fill a queue
  const fine = (s: SimState) => s.metrics.errorRate < 0.01 && s.metrics.throttled < 0.01;
  let lo = 0, hi = 100;
  while (hi < MAX && fine(run(hi))) { lo = hi; hi *= 3; }
  if (hi >= MAX) return { rps: MAX, first: null, firstId: null, capped: true };
  for (let i = 0; i < 9; i++) { const mid = lo + (hi - lo) / 2; if (fine(run(mid))) lo = mid; else hi = mid; }
  const s = run(hi * 1.05);
  const worst = g.nodes.filter((n) => n.kind !== "client")
    .map((n) => ({ n, short: s.metrics.throttled > 0.01 && n.kind === "gateway" && s.nodes[n.id].in > (n.limit ?? Infinity) ? 1 : 1 - s.nodes[n.id].ok }))
    .sort((a, b) => b.short - a.short || s.nodes[b.n.id].util - s.nodes[a.n.id].util)[0];
  return { rps: Number(lo.toPrecision(2)), first: worst ? nameOf(g, worst.n.id) : null, firstId: worst?.n.id ?? null, capped: false };
}

export function costs(g: Graph, s: SimState) {
  return g.nodes.filter((n) => n.kind !== "client").map((n) => ({ id: n.id, name: nameOf(g, n.id), kind: KINDS[n.kind].name, cost: nodeCost(n, s.nodes[n.id]) })).filter((c) => c.cost > 0).sort((a, b) => b.cost - a.cost);
}

/** Lays a design out in columns by how far each part is from the users. */
export function tidy(g: Graph, tall = false): Graph {
  const depth = new Map(g.nodes.map((n) => [n.id, 0]));
  for (let i = 0; i < g.nodes.length; i++)
    for (const e of g.edges) depth.set(e.to, Math.max(depth.get(e.to) ?? 0, (depth.get(e.from) ?? 0) + 1));
  const cols = new Map<number, string[]>();
  for (const n of [...g.nodes].sort((a, b) => (tall ? a.x - b.x : a.y - b.y))) cols.set(depth.get(n.id)!, [...(cols.get(depth.get(n.id)!) ?? []), n.id]);
  const most = Math.max(...[...cols.values()].map((c) => c.length));
  return {
    ...g,
    nodes: g.nodes.map((n) => {
      const d = depth.get(n.id)!, col = cols.get(d)!, at = col.indexOf(n.id) + (most - col.length) / 2;
      return tall ? { ...n, x: Math.round(at * 16) * 10, y: d * 110 } : { ...n, x: d * 200, y: Math.round(at * 11) * 10 };
    }),
  };
}
