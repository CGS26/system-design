import type { Graph, Kind, NodeState, SimNode } from "./types";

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
  /** Lesson that explains it. */
  lesson: string;
  group: Group;
  to: Kind[];
}

export const GROUPS = ["Edge", "Compute", "Data", "Messaging", "AI and outside services", "Agents", "Operations"] as const;
export type Group = (typeof GROUPS)[number];

export const KINDS: Record<Kind, KindSpec> = {
  client: { name: "Clients", short: "Users", capacity: Infinity, base: 0, cost: 0, max: 1, lesson: "request-journey", group: "Edge",
    about: "Where traffic starts. Splits requests evenly across whatever it connects to and has no idea which targets are down.",
    to: ["cdn", "lb", "gateway", "service", "dns", "waf", "socket", "fn"] },
  cdn: { name: "CDN", short: "Edge cache", capacity: 200_000, base: 8, cost: 200, max: 4, lesson: "cdn", group: "Edge",
    about: "Serves static files near the user. Misses and dynamic requests continue to the origin.",
    to: ["lb", "gateway", "service", "blob", "waf", "fn"] },
  lb: { name: "Load balancer", short: "Round robin", capacity: 50_000, base: 1, cost: 25, max: 4, lesson: "load-balancing", group: "Edge",
    about: "Spreads requests evenly over healthy targets and stops sending to dead ones.",
    to: ["service", "gateway", "fn", "socket"] },
  gateway: { name: "API gateway", short: "Rate limit", capacity: 20_000, base: 2, cost: 60, max: 10, lesson: "rate-limiting", group: "Edge",
    about: "Admits requests up to its limit and rejects the rest with a 429, so the systems behind it stay healthy.",
    to: ["lb", "service", "fn", "auth", "monitor"] },
  service: { name: "App server", short: "Stateless", capacity: 1_000, base: 20, cost: 70, max: 60, lesson: "scaling", group: "Compute",
    about: "Runs your code. Stateless, so you scale it by adding copies. Autoscaling adds them for you, after a short delay.",
    to: ["service", "lb", "gateway", "fn", "cache", "db", "nosql", "replica", "queue", "stream", "blob", "search", "auth", "coord", "model", "vector", "agent", "external", "monitor"] },
  cache: { name: "Cache", short: "In memory", capacity: 80_000, base: 1, cost: 120, max: 10, lesson: "caching", group: "Data",
    about: "Answers hot reads from memory. Misses fall through to the database. After a restart it is empty and warms up over several seconds.",
    to: [] },
  db: { name: "Database", short: "Primary", capacity: 4_000, base: 8, cost: 400, max: 1, lesson: "choosing-a-database", group: "Data",
    about: "Source of truth. A write costs twice as much as a read. Connect two or more and they behave as shards.",
    to: ["replica", "stream"] },
  replica: { name: "Read replica", short: "Follower", capacity: 4_000, base: 8, cost: 300, max: 15, lesson: "replication", group: "Data",
    about: "Takes reads off the primary. Connect the primary to it for replication and it is promoted if the primary dies.",
    to: [] },
  queue: { name: "Queue", short: "Buffer", capacity: 50_000, base: 3, cost: 150, max: 6, lesson: "queues", group: "Messaging",
    about: "Accepts writes now so workers can process them later. Absorbs spikes, but cannot fix a permanent shortfall.",
    to: ["worker", "fn", "agent"] },
  worker: { name: "Worker", short: "Consumer", capacity: 450, base: 30, cost: 70, max: 60, lesson: "queues", group: "Compute",
    about: "Pulls from a queue at its own pace and writes the result to storage.",
    to: ["db", "nosql", "cache", "blob", "search", "warehouse", "push", "external", "model", "vector", "queue", "stream", "coord", "monitor"] },
  blob: { name: "Object store", short: "Files", capacity: 10_000, base: 40, cost: 50, max: 10, lesson: "object-storage", group: "Data",
    about: "Cheap storage for images, video and other files. Slower than a cache, close to limitless in size.",
    to: [] },
  search: { name: "Search index", short: "Inverted index", capacity: 3_000, base: 25, cost: 350, max: 10, lesson: "search", group: "Data",
    about: "Handles text queries. When connected, one in five reads goes here instead of the database.",
    to: [] },
  dns: { name: "DNS", short: "Routing", capacity: 1_000_000, base: 1, cost: 10, max: 1, lesson: "dns", group: "Edge",
    about: "Points users at a site, a region or a CDN. Splits traffic between targets, or keeps the later ones in reserve. Clients remember answers, so a dead target keeps getting traffic until the TTL runs out.",
    to: ["cdn", "waf", "lb", "gateway", "socket", "service"] },
  waf: { name: "Firewall", short: "Filter", capacity: 150_000, base: 1, cost: 150, max: 4, lesson: "abuse", group: "Edge",
    about: "Recognises junk traffic and drops 97% of it before it reaches anything expensive. Add attack traffic to see it work.",
    to: ["cdn", "lb", "gateway", "socket", "service", "fn"] },
  socket: { name: "Realtime gateway", short: "Open sockets", capacity: 30_000, base: 2, cost: 90, max: 20, lesson: "realtime", group: "Edge",
    about: "Holds a long-lived connection to each user and passes messages to your code. Being down cuts everyone connected to it.",
    to: ["lb", "gateway", "service", "fn"] },
  fn: { name: "Functions", short: "Serverless", capacity: 50, base: 25, cost: 0, max: 400, lesson: "serverless", group: "Compute",
    about: "Starts a copy for each bit of load and nothing when idle, up to a limit you choose. New copies start cold, which adds a delay. You pay per request, which is cheap when quiet and expensive when busy.",
    to: ["fn", "cache", "db", "nosql", "replica", "queue", "stream", "blob", "search", "warehouse", "push", "auth", "coord", "model", "vector", "agent", "external", "monitor"] },
  nosql: { name: "Key-value store", short: "Partitioned", capacity: 6_000, base: 5, cost: 250, max: 40, lesson: "nosql", group: "Data",
    about: "Splits data over many nodes and keeps three copies, so it scales writes by adding nodes. A write costs three units of work. Reading from a majority is fresher, slower and costs twice as much.",
    to: ["stream"] },
  stream: { name: "Event stream", short: "Ordered log", capacity: 100_000, base: 4, cost: 300, max: 10, lesson: "event-streams", group: "Messaging",
    about: "Keeps an ordered log that many consumers read at their own pace. Unlike a queue, every connected consumer gets every event, so one slow reader doesn't hold up the others.",
    to: ["worker", "fn", "warehouse", "agent"] },
  scheduler: { name: "Scheduler", short: "Batch jobs", capacity: 1_000_000, base: 0, cost: 10, max: 1, lesson: "job-scheduling", group: "Messaging",
    about: "Starts work by the clock, not by user request. It runs a short batch every so often, like a nightly job sped up.",
    to: ["queue", "stream", "worker", "fn", "service"] },
  auth: { name: "Identity service", short: "Sign-in check", capacity: 10_000, base: 4, cost: 90, max: 10, lesson: "identity", group: "Operations",
    about: "Checks who is calling. Every dynamic request waits for it, so when it's down nobody gets in.",
    to: [] },
  warehouse: { name: "Data warehouse", short: "Analytics", capacity: 20_000, base: 800, cost: 600, max: 10, lesson: "analytics", group: "Data",
    about: "Stores history by column for big reports. Slow for one row, fast for a billion. Feed it from workers or a stream, never from a user's request.",
    to: [] },
  push: { name: "Push sender", short: "Notifications", capacity: 20_000, base: 10, cost: 100, max: 20, lesson: "realtime", group: "Messaging",
    about: "Delivers messages to phones and open connections. Set the fan-out on the worker that feeds it to see one post become thousands of deliveries.",
    to: [] },
  model: { name: "Model server", short: "GPU inference", capacity: 20, base: 400, cost: 1_200, max: 40, lesson: "ai-systems", group: "AI and outside services",
    about: "Runs a machine learning model on a GPU. Slow, costly and tiny in capacity next to everything else here. A cache in front answers repeated questions.",
    to: [] },
  vector: { name: "Vector database", short: "Similarity", capacity: 2_000, base: 15, cost: 300, max: 10, lesson: "ai-systems", group: "AI and outside services",
    about: "Finds the items closest in meaning to a question. Used for recommendations and for giving a model the right documents.",
    to: [] },
  external: { name: "Outside service", short: "Third party", capacity: 500, base: 180, cost: 0, max: 1, lesson: "resilience", group: "AI and outside services",
    about: "Someone else's API, such as a payment provider. You can't scale it or fix it. Put a queue or a circuit breaker between it and your users.",
    to: [] },
  coord: { name: "Coordination", short: "Locks, leaders", capacity: 3_000, base: 6, cost: 180, max: 1, lesson: "consensus", group: "Operations",
    about: "A small cluster that agrees on who holds a lock or who leads. Every write waits for it. Adding members makes it safer, not faster.",
    to: [] },
  monitor: { name: "Monitoring", short: "Metrics, logs", capacity: 120_000, base: 2, cost: 150, max: 10, lesson: "observability", group: "Operations",
    about: "Collects metrics, logs and traces. Nothing waits for it, so losing it doesn't hurt users. You just can't see what's happening.",
    to: [] },
  agent: { name: "Agent", short: "Model in a loop", capacity: 40, base: 5, cost: 70, max: 60, lesson: "agents", group: "Agents",
    about: "Works on a task in steps: asks a model what to do, uses a tool, looks at the result, and goes round again. One copy gets through 40 steps a second, because it mostly waits.",
    to: ["model", "router", "tools", "memory", "vector", "guard", "human", "agent", "queue", "stream", "db", "nosql", "cache", "blob", "push", "monitor"] },
  router: { name: "Model router", short: "Picks a model", capacity: 5_000, base: 8, cost: 60, max: 10, lesson: "agent-operations", group: "Agents",
    about: "Sends easy steps to a small model and hard ones to a large model. If one kind is down, the other takes everything.",
    to: ["model"] },
  tools: { name: "Tool server", short: "Actions, lookups", capacity: 800, base: 60, cost: 80, max: 20, lesson: "agent-tools", group: "Agents",
    about: "Everything an agent may do or look up, behind one door that checks each call. Often speaks the Model Context Protocol (MCP). Six steps in ten use it.",
    to: ["db", "nosql", "replica", "search", "blob", "warehouse", "external", "service", "fn", "monitor"] },
  memory: { name: "Agent memory", short: "Notes, progress", capacity: 6_000, base: 6, cost: 150, max: 10, lesson: "agent-context", group: "Agents",
    about: "Keeps notes outside the prompt. Without it, every step sends the whole history again, so long tasks get slower and dearer as they go.",
    to: [] },
  guard: { name: "Guardrail", short: "Checks content", capacity: 1_000, base: 40, cost: 200, max: 20, lesson: "agent-safety", group: "Agents",
    about: "Looks for planted instructions in everything the agent reads, and for things it shouldn't say or do. Catches about nine in ten. Tasks wait for it, so when it's down they stop.",
    to: [] },
  human: { name: "Human approval", short: "People decide", capacity: 0.05, base: 20_000, cost: 3_000, max: 200, lesson: "agent-safety", group: "Agents",
    about: "People approve the riskiest tasks before anything happens. One person decides about 180 an hour, so choose carefully what reaches them.",
    to: [] },
};

export const PALETTE = (Object.keys(KINDS) as Kind[]);
/** Things with no place of their own: they sit wherever their users are. */
export const GLOBAL: readonly Kind[] = ["dns", "cdn", "waf", "external"];
/** Optional dependencies a compute node calls for a share of its requests. */
export const SHARED: readonly Kind[] = ["search", "model", "vector", "external", "agent", "human"];
const NEEDS_SHARE: Partial<Record<Kind, number>> = { search: 0.2, model: 0.05, vector: 0.05, external: 1, agent: 1, human: 0.1 };
export const shareOf = (n: SimNode) => n.share ?? NEEDS_SHARE[n.kind] ?? 1;
/** Dollars a month for each request per second a function serves. */
export const FN_RATE = 0.5;

/** One instance's figures, using the design's own where it has them. */
const SMALL = { capacity: 90, base: 150, cost: 700 };
const spec = (n: SimNode) => (n.tier === "small" ? SMALL : KINDS[n.kind]);
export const capOf = (n: SimNode) => n.cap ?? spec(n).capacity;
export const baseOf = (n: SimNode) => n.base ?? spec(n).base;
export const priceOf = (n: SimNode) => n.price ?? (n.kind === "fn" ? FN_RATE : spec(n).cost);
export const stepsOf = (n: SimNode) => n.steps ?? 8;
/** Work one instance finishes in a second. An agent's capacity is in steps, and its work arrives as tasks. */
export const eachOf = (n: SimNode) => capOf(n) / (n.kind === "agent" ? stepsOf(n) : 1);

export function nodeCapacity(n: SimNode, instances = n.instances) {
  return n.dead ? 0 : (eachOf(n) * instances * (n.size ?? 1)) / (n.slow ?? 1);
}
export function nodeCost(n: SimNode, st?: NodeState) {
  if (n.kind === "fn") return n.dead ? 0 : (st?.in ?? 0) * priceOf(n);
  return priceOf(n) * (st?.instances ?? n.instances) * (n.size ?? 1);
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
  if (kind === "nosql") n.instances = 3;
  if (kind === "fn") n.instances = 100;
  if (kind === "scheduler") n.rate = 1_000;
  if (kind === "dns") n.ttl = 5;
  if (kind === "agent") Object.assign(n, { steps: 8, maxSteps: 25, resume: true });
  if (kind === "db" || kind === "replica") n.size = 1;
  return { ...n, ...extra };
}
