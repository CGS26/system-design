import type { Graph, Kind, SimNode } from "./types";

export interface KindSpec {
  name: string;
  short: string;
  /** Requests per second one instance sustains. */
  capacity: number;
  /** Unloaded service time in milliseconds. */
  base: number;
  /** Illustrative monthly cost per instance, in dollars. */
  cost: number;
  max: number;
  about: string;
  to: Kind[];
}

export const KINDS: Record<Kind, KindSpec> = {
  client: { name: "Clients", short: "Users", capacity: Infinity, base: 0, cost: 0, max: 1,
    about: "Where traffic starts. Splits requests evenly across whatever it connects to and has no idea which targets are down.",
    to: ["cdn", "lb", "gateway", "service"] },
  cdn: { name: "CDN", short: "Edge cache", capacity: 200_000, base: 8, cost: 200, max: 4,
    about: "Serves static files near the user. Misses and dynamic requests continue to the origin.",
    to: ["lb", "gateway", "service", "blob"] },
  lb: { name: "Load balancer", short: "Round robin", capacity: 50_000, base: 1, cost: 25, max: 4,
    about: "Spreads requests evenly over healthy targets and stops sending to dead ones.",
    to: ["service", "gateway"] },
  gateway: { name: "API gateway", short: "Rate limit", capacity: 20_000, base: 2, cost: 60, max: 10,
    about: "Admits requests up to its limit and rejects the rest with a 429, so the systems behind it stay healthy.",
    to: ["lb", "service"] },
  service: { name: "App server", short: "Stateless", capacity: 1_000, base: 20, cost: 70, max: 60,
    about: "Runs your code. Stateless, so you scale it by adding copies. Autoscaling reacts after about three seconds.",
    to: ["service", "lb", "cache", "db", "replica", "queue", "blob", "search"] },
  cache: { name: "Cache", short: "In memory", capacity: 80_000, base: 1, cost: 120, max: 10,
    about: "Answers hot reads from memory. Misses fall through to the database. After a restart it is empty and warms up over several seconds.",
    to: [] },
  db: { name: "Database", short: "Primary", capacity: 4_000, base: 8, cost: 400, max: 1,
    about: "Source of truth. A write costs twice as much as a read. Connect two or more and they behave as shards.",
    to: ["replica"] },
  replica: { name: "Read replica", short: "Follower", capacity: 4_000, base: 8, cost: 300, max: 15,
    about: "Takes reads off the primary. Connect the primary to it for replication and it is promoted if the primary dies.",
    to: [] },
  queue: { name: "Queue", short: "Buffer", capacity: 50_000, base: 3, cost: 150, max: 6,
    about: "Accepts writes now so workers can process them later. Absorbs spikes, but cannot fix a permanent shortfall.",
    to: ["worker"] },
  worker: { name: "Worker", short: "Consumer", capacity: 450, base: 30, cost: 70, max: 60,
    about: "Pulls from a queue at its own pace and writes the result to storage.",
    to: ["db", "cache", "blob", "search"] },
  blob: { name: "Object store", short: "Files", capacity: 10_000, base: 40, cost: 50, max: 10,
    about: "Cheap storage for images, video and other files. Slower than a cache, close to limitless in size.",
    to: [] },
  search: { name: "Search index", short: "Inverted index", capacity: 3_000, base: 25, cost: 350, max: 10,
    about: "Handles text queries. When connected, one in five reads goes here instead of the database.",
    to: [] },
};

export const PALETTE = (Object.keys(KINDS) as Kind[]).filter((k) => k !== "client");

export function nodeCapacity(n: SimNode, instances = n.instances) {
  return n.dead ? 0 : KINDS[n.kind].capacity * instances * (n.size ?? 1);
}

/** Explains why an edge is not allowed, or returns null when it is fine. */
export function edgeProblem(g: Graph, from: string, to: string): string | null {
  const a = g.nodes.find((n) => n.id === from);
  const b = g.nodes.find((n) => n.id === to);
  if (!a || !b) return "That component no longer exists.";
  if (from === to) return "A component can't connect to itself.";
  if (g.edges.some((e) => e.from === from && e.to === to)) return "Those two are already connected.";
  if (!KINDS[a.kind].to.includes(b.kind))
    return `${KINDS[a.kind].name} doesn't send traffic to ${KINDS[b.kind].name.toLowerCase()}.`;
  const seen = new Set<string>();
  const stack = [to];
  while (stack.length) {
    const id = stack.pop()!;
    if (id === from) return "That would create a loop.";
    if (seen.has(id)) continue;
    seen.add(id);
    for (const e of g.edges) if (e.from === id) stack.push(e.to);
  }
  return null;
}

export function makeNode(kind: Kind, id: string, x: number, y: number, extra: Partial<SimNode> = {}): SimNode {
  const n: SimNode = { id, kind, x, y, instances: 1 };
  if (kind === "cdn") n.hit = 0.95;
  if (kind === "cache") n.hit = 0.9;
  if (kind === "gateway") n.limit = 5_000;
  if (kind === "db" || kind === "replica") n.size = 1;
  return { ...n, ...extra };
}
