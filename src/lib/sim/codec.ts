import { KINDS, edgeProblem } from "./kinds";
import type { Graph, Kind, SimNode, Traffic } from "./types";

export interface Design { graph: Graph; traffic: Traffic }

const num = (v: unknown, lo: number, hi: number, d: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

/** Rebuilds a design from untrusted input, dropping anything invalid. */
export function clean(input: unknown): Design | null {
  const g = obj(obj(input).graph);
  if (!Array.isArray(g.nodes)) return null;
  const nodes: SimNode[] = [];
  for (const raw of g.nodes.slice(0, 60)) {
    const r = obj(raw);
    if (typeof r.id !== "string" || typeof r.kind !== "string" || !Object.hasOwn(KINDS, r.kind)) continue;
    const id = r.id.slice(0, 40);
    if (nodes.some((n) => n.id === id)) continue;
    const kind = r.kind as Kind;
    const n: SimNode = {
      id, kind, x: num(r.x, -5000, 5000, 0), y: num(r.y, -5000, 5000, 0),
      instances: Math.round(num(r.instances, 1, KINDS[kind].max, 1)),
    };
    if (typeof r.label === "string" && r.label) n.label = r.label.slice(0, 14);
    if (kind === "db" || kind === "replica") n.size = [1, 2, 4, 8].includes(r.size as number) ? (r.size as number) : 1;
    if (kind === "cdn" || kind === "cache") n.hit = num(r.hit, 0, 0.99, 0.9);
    if (kind === "gateway") n.limit = Math.round(num(r.limit, 100, 200_000, 5000));
    if (kind === "service" && r.autoscale === true) n.autoscale = true;
    if (r.dead === true && kind !== "client") n.dead = true;
    nodes.push(n);
  }
  if (!nodes.some((n) => n.kind === "client")) return null;
  const graph: Graph = { nodes, edges: [] };
  for (const raw of Array.isArray(g.edges) ? g.edges.slice(0, 200) : []) {
    const { from, to } = obj(raw);
    if (typeof from === "string" && typeof to === "string" && !edgeProblem(graph, from, to)) graph.edges.push({ from, to });
  }
  const t = obj(obj(input).traffic);
  return {
    graph,
    traffic: {
      rps: num(t.rps, 10, 1_000_000, 1000), read: num(t.read, 0, 1, 0.9),
      static: num(t.static, 0, 1, 0.2), retries: Math.round(num(t.retries, 0, 5, 0)),
    },
  };
}

export function encode(d: Design): string {
  const raw = new TextEncoder().encode(JSON.stringify(d));
  let s = "";
  for (const b of raw) s += String.fromCharCode(b);
  return btoa(s).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function decode(s: string): Design | null {
  try {
    const bin = atob(s.replaceAll("-", "+").replaceAll("_", "/"));
    return clean(JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))));
  } catch {
    return null;
  }
}
