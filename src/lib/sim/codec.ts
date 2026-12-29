import { GLOBAL, KINDS, SHARED, edgeProblem } from "./kinds";
import { PATTERNS } from "./patterns";
import { MAX_REGIONS, RULES, RULE_RANGE, pairKey, worldOf } from "./world";
import type { Graph, Kind, Pattern, Rules, SimNode, Traffic, World } from "./types";

export interface Design { graph: Graph; traffic: Traffic }

const num = (v: unknown, lo: number, hi: number, d: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

function cleanWorld(input: unknown): World | undefined {
  const w = obj(input);
  if (!Array.isArray(w.regions)) return undefined;
  const regions = w.regions.slice(0, MAX_REGIONS).map((r, i) => (typeof r === "string" && r.trim() ? r.slice(0, 14) : "ABCDEF"[i]));
  if (!regions.length) return undefined;
  const world: World = { regions };
  const d = obj(w.delay), delay: Record<string, number> = {};
  regions.forEach((_, a) => regions.forEach((_, b) => { const k = pairKey(a, b); if (a < b && typeof d[k] === "number") delay[k] = num(d[k], 0, 1000, 80); }));
  if (Object.keys(delay).length) world.delay = delay;
  const r = obj(w.rules), rules: Partial<Rules> = {};
  for (const k of Object.keys(RULES) as (keyof Rules)[]) if (typeof r[k] === "number") rules[k] = num(r[k], ...RULE_RANGE[k], RULES[k]);
  if (Object.keys(rules).length) world.rules = rules;
  return world;
}

/** Rebuilds a design from untrusted input, dropping anything invalid. */
export function clean(input: unknown): Design | null {
  const g = obj(obj(input).graph);
  if (!Array.isArray(g.nodes)) return null;
  const world = cleanWorld(g.world);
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
    if ((kind === "service" || kind === "worker" || kind === "agent") && r.autoscale === true) n.autoscale = true;
    const region = Math.round(num(r.region, 0, worldOf({ nodes, edges: [], world }).regions.length - 1, 0));
    if (region && !GLOBAL.includes(kind)) n.region = region;
    const slow = num(r.slow, 1, 20, 1);
    if (slow > 1 && kind !== "client") n.slow = slow;
    if (typeof r.wait === "number") n.wait = num(r.wait, 0.05, 5, 1);
    if (r.breaker === true && (kind === "service" || kind === "fn")) n.breaker = true;
    if (r.weighted === true && kind === "lb") n.weighted = true;
    if (kind === "cache" && (r.mode === "through" || r.mode === "behind")) n.mode = r.mode;
    if (r.sync === true && kind === "db") n.sync = true;
    if (r.quorum === true && kind === "nosql") n.quorum = true;
    if (typeof r.share === "number" && SHARED.includes(kind)) n.share = num(r.share, 0, 1, 1);
    if (typeof r.fanout === "number" && kind === "worker") n.fanout = Math.round(num(r.fanout, 1, 1000, 1));
    if (kind === "agent") {
      n.steps = Math.round(num(r.steps, 1, 40, 8));
      if (typeof r.maxSteps === "number") n.maxSteps = Math.round(num(r.maxSteps, 1, 200, 25));
      if (r.check === true) n.check = true;
      if (r.resume === true) n.resume = true;
      if (typeof r.fanout === "number") n.fanout = Math.round(num(r.fanout, 1, 20, 1));
    }
    if (kind === "tools" && r.readonly === true) n.readonly = true;
    if (kind === "model" && r.tier === "small") n.tier = "small";
    if (kind === "router" && typeof r.easy === "number") n.easy = num(r.easy, 0, 1, 0.7);
    if (kind === "scheduler") n.rate = Math.round(num(r.rate, 10, 100_000, 1000));
    if (kind === "dns") { n.ttl = num(r.ttl, 0, 60, 5); if (r.standby === true) n.standby = true; }
    if (kind === "client") { if (typeof r.users === "number") n.users = num(r.users, 1, 100, 1); }
    else {
      if (typeof r.cap === "number") n.cap = num(r.cap, kind === "human" ? 0.001 : 1, 1_000_000, KINDS[kind].capacity);
      if (typeof r.base === "number") n.base = num(r.base, 0.1, kind === "human" ? 3_600_000 : 10_000, KINDS[kind].base);
      if (typeof r.price === "number") n.price = num(r.price, 0, 100_000, KINDS[kind].cost);
    }
    if (kind === "waf" && typeof r.leak === "number") n.leak = num(r.leak, 0, 1, 0.03);
    if (kind === "scheduler" && typeof r.every === "number") n.every = num(r.every, 5, 120, 20);
    if (kind === "scheduler" && typeof r.lasts === "number") n.lasts = num(r.lasts, 1, 60, 5);
    if (r.dead === true && kind !== "client") n.dead = true;
    nodes.push(n);
  }
  if (!nodes.some((n) => n.kind === "client")) return null;
  const graph: Graph = { nodes, edges: [], ...(world && { world }) };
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
      ...(num(t.attack, 0, 1_000_000, 0) > 0 && { attack: num(t.attack, 0, 1_000_000, 0) }),
      ...(typeof t.pattern === "string" && t.pattern !== "steady" && Object.hasOwn(PATTERNS, t.pattern) && { pattern: t.pattern as Pattern }),
      ...(typeof t.peak === "number" && { peak: num(t.peak, 1, 20, 5) }),
      ...(typeof t.every === "number" && { every: num(t.every, 5, 120, 20) }),
    },
  };
}

export function encode(d: Design): string {
  const raw = new TextEncoder().encode(JSON.stringify(d));
  let s = "";
  for (const b of raw) s += String.fromCharCode(b);
  return btoa(s).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

const HASH = "#d=";
export const linkTo = (d: Design) => `/playground${HASH}${encode(d)}`;
export const isShared = (hash: string) => hash.startsWith(HASH);
export const fromHash = (hash: string) => (isShared(hash) ? decode(hash.slice(HASH.length)) : null);

/** Whether going from one address to another on the same page should load a design. Ordinary in-page links should not. */
export function changesDesign(from: string, to: string): boolean {
  const a = new URL(from).hash, b = new URL(to).hash;
  return isShared(b) || (!b && isShared(a));
}

export function decode(s: string): Design | null {
  try {
    const bin = atob(s.replaceAll("-", "+").replaceAll("_", "/"));
    return clean(JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))));
  } catch {
    return null;
  }
}
