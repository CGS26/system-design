import { settle, initSim, step } from "./engine";
import { GLOBAL, KINDS, makeNode as n } from "./kinds";
import { DEFAULT_WORLD, standard } from "./world";
import { MORE } from "./challenges-more";
import { REAL } from "./challenges-real";
import { AGENT } from "./challenges-agents";
import { LEVELS, type Level } from "@/lib/curriculum";
import { pct, span } from "@/lib/format";
import type { Graph, Kind, SimNode, Traffic } from "./types";

export interface Goal {
  maxError: number;
  maxP99: number;
  maxCost: number;
  /** Re-run the test with each component of these kinds taken down in turn. */
  survive?: Kind[];
  /** Accept other sound choices: a key-value store with spare copies for a database, or no cache at all. */
  open?: boolean;
  /** Also take down each region in turn. */
  regions?: boolean;
  /** Highest share of traffic the gateway may reject. */
  maxThrottled?: number;
  /** Every confirmed write must already be on two machines. */
  durable?: boolean;
  /** For agents: least share of tasks answered correctly, most that end in harm, and longest typical task in seconds. */
  agent?: { correct: number; harm?: number; seconds?: number };
}

/** A bad day the design must get through: some parts changed, different traffic, or both. */
export interface Drill { name: string; ids?: string[]; set?: Pick<SimNode, "dead" | "slow">; traffic?: Partial<Traffic> }

export interface Challenge {
  id: string;
  title: string;
  level: Level;
  brief: string;
  hint: string;
  lesson: string;
  traffic: Traffic;
  /** Multiplies traffic for 8 seconds in every 24. */
  spike?: number;
  goal: Goal;
  /** Parts of the brief that must stay and stay connected, besides the kinds that always do. */
  keep?: string[];
  drills?: Drill[];
  /** A whole system with several problems at once. */
  real?: boolean;
  /** Graded on how well an agent does its work. */
  agents?: boolean;
  start: Graph;
  solution: Graph;
}

export interface Check { label: string; actual: string; pass: boolean }
export interface Verdict { pass: boolean; checks: Check[] }

const C = 200;
const R = 110;
const edges = (s: string) => s.trim().split(/\s+/).map((p) => ({ from: p.split(">")[0], to: p.split(">")[1] }));
const users = (y = R) => n("client", "users", 0, y);

const CORE: Challenge[] = [
  {
    id: "first-thousand", title: "Your first real traffic", level: "Beginner", lesson: "scaling",
    brief: "You launched on one server. A post about you just hit the front page and 3,000 requests a second are arriving. Keep the site up.",
    hint: "One app server handles about 1,000 requests a second. The database is fine. Which box is orange?",
    traffic: { rps: 3_000, read: 0.95, static: 0.2, retries: 0 },
    goal: { maxError: 0.01, maxP99: 150, maxCost: 900 },
    start: { nodes: [users(), n("service", "app", C, R), n("db", "db", 2 * C, R)], edges: edges("users>app app>db") },
    solution: { nodes: [users(), n("lb", "lb", C, R), n("service", "app", 2 * C, R, { instances: 5 }), n("db", "db", 3 * C, R)], edges: edges("users>lb lb>app app>db") },
  },
  {
    id: "hot-reads", title: "The database is melting", level: "Beginner", lesson: "caching",
    brief: "Traffic is 95% reads and the same few thousand rows are read again and again. The database can't keep up, and a bigger one breaks the budget.",
    hint: "Reads that never reach the database cost it nothing.",
    traffic: { rps: 14_000, read: 0.95, static: 0.1, retries: 0 },
    goal: { maxError: 0.01, maxP99: 150, maxCost: 2_200 },
    start: { nodes: [users(), n("lb", "lb", C, R), n("service", "app", 2 * C, R, { instances: 18 }), n("db", "db", 3 * C, R)], edges: edges("users>lb lb>app app>db") },
    solution: { nodes: [users(), n("lb", "lb", C, R), n("service", "app", 2 * C, R, { instances: 18 }), n("cache", "cache", 3 * C, 0), n("db", "db", 3 * C, R)], edges: edges("users>lb lb>app app>cache app>db") },
  },
  {
    id: "static-flood", title: "Launch day in every timezone", level: "Intermediate", lesson: "cdn",
    brief: "Your new landing page is mostly images and scripts, and 60,000 requests a second want them. Your app servers are busy handing out the same logo.",
    hint: "Static files don't need your code at all. Serve them before they reach it.",
    traffic: { rps: 60_000, read: 0.99, static: 0.9, retries: 0 },
    goal: { maxError: 0.01, maxP99: 200, maxCost: 2_500 },
    start: { nodes: [users(), n("lb", "lb", C, R, { instances: 2 }), n("service", "app", 2 * C, R, { instances: 14 }), n("db", "db", 3 * C, R, { size: 2 })], edges: edges("users>lb lb>app app>db") },
    solution: { nodes: [users(), n("cdn", "cdn", C, R), n("lb", "lb", 2 * C, 0), n("blob", "files", 2 * C, 2 * R), n("service", "app", 3 * C, 0, { instances: 14 }), n("db", "db", 4 * C, 0, { size: 2 })], edges: edges("users>cdn cdn>lb cdn>files lb>app app>db") },
  },
  {
    id: "no-spof", title: "Pull the plug", level: "Intermediate", lesson: "replication",
    brief: "We will take down every app server group and the primary database, one at a time. Users should barely notice.",
    hint: "Two of everything that can die. A replica connected to the primary is promoted when the primary goes down.",
    traffic: { rps: 2_000, read: 0.8, static: 0.1, retries: 1 },
    goal: { maxError: 0.01, maxP99: 200, maxCost: 1_400, survive: ["service", "db"] },
    start: { nodes: [users(), n("lb", "lb", C, R), n("service", "app-1", 2 * C, R, { instances: 3 }), n("db", "primary", 3 * C, R)], edges: edges("users>lb lb>app-1 app-1>primary") },
    solution: { nodes: [users(), n("lb", "lb", C, R), n("service", "app-1", 2 * C, 0, { instances: 3 }), n("service", "app-2", 2 * C, 2 * R, { instances: 3 }), n("db", "primary", 3 * C, 0), n("replica", "standby", 3 * C, 2 * R)], edges: edges("users>lb lb>app-1 lb>app-2 app-1>primary app-2>primary app-1>standby app-2>standby primary>standby") },
  },
  {
    id: "write-spikes", title: "Flash sale", level: "Intermediate", lesson: "queues",
    brief: "Orders arrive in bursts: fourteen times normal traffic for eight seconds, then quiet. Sizing the database for the peak would cost more than you make.",
    hint: "The average is affordable. Something needs to hold the burst until the workers catch up.",
    traffic: { rps: 420, read: 0.3, static: 0, retries: 0 }, spike: 14,
    goal: { maxError: 0.01, maxP99: 150, maxCost: 1_500 },
    start: { nodes: [users(), n("lb", "lb", C, R), n("service", "app", 2 * C, R, { instances: 7 }), n("db", "db", 3 * C, R)], edges: edges("users>lb lb>app app>db") },
    solution: { nodes: [users(), n("lb", "lb", C, R), n("service", "app", 2 * C, R, { instances: 7 }), n("queue", "orders", 3 * C, 0), n("worker", "workers", 4 * C, 0, { instances: 4 }), n("cache", "cache", 3 * C, 2 * R), n("db", "db", 4 * C, R)], edges: edges("users>lb lb>app app>orders app>cache app>db orders>workers workers>db") },
  },
  {
    id: "retry-storm", title: "The retry storm", level: "Advanced", lesson: "resilience",
    brief: "Clients retry three times on failure, so every error makes the overload worse. You can't afford to serve everyone. Serve most of them well.",
    hint: "A fast, honest \"not now\" is cheaper than a slow failure. Set the limit just below what the back end can take.",
    traffic: { rps: 9_000, read: 0.7, static: 0, retries: 3 },
    goal: { maxError: 0.01, maxP99: 200, maxCost: 1_600, maxThrottled: 0.35 },
    start: { nodes: [users(), n("lb", "lb", C, R), n("service", "app", 2 * C, R, { instances: 8 }), n("db", "db", 3 * C, R, { size: 2 })], edges: edges("users>lb lb>app app>db") },
    solution: { nodes: [users(), n("gateway", "gateway", C, R, { limit: 6_000 }), n("service", "app", 2 * C, R, { instances: 7 }), n("db", "db", 3 * C, R, { size: 2 }), n("cache", "cache", 3 * C, 0)], edges: edges("users>gateway gateway>app app>db app>cache") },
  },
  {
    id: "write-wall", title: "The write wall", level: "Advanced", lesson: "sharding",
    brief: "Sensors send 12,000 writes a second, all day. A cache can't help and a queue only delays the problem. The largest database you can buy is already in place.",
    hint: "Replicas copy every write. Only splitting the data splits the writes.",
    traffic: { rps: 15_000, read: 0.2, static: 0, retries: 0 },
    goal: { maxError: 0.01, maxP99: 150, maxCost: 6_500 },
    start: { nodes: [users(), n("lb", "lb", C, R), n("service", "app", 2 * C, R, { instances: 20 }), n("db", "db", 3 * C, R, { size: 4 })], edges: edges("users>lb lb>app app>db") },
    solution: { nodes: [users(), n("lb", "lb", C, R), n("service", "app", 2 * C, R, { instances: 20 }), n("db", "shard-a", 3 * C, 0, { size: 4 }), n("db", "shard-b", 3 * C, R, { size: 4 }), n("db", "shard-c", 3 * C, 2 * R, { size: 4 })], edges: edges("users>lb lb>app app>shard-a app>shard-b app>shard-c") },
  },
  {
    id: "the-big-one", title: "The big one", level: "Advanced", lesson: "putting-it-together",
    brief: "100,000 requests a second, a mix of everything, under a tight budget. The cache cluster will fail halfway through and you must stay up.",
    hint: "Put static files on a CDN first and see how small the problem gets. Then make sure losing one cache is only half a loss.",
    traffic: { rps: 100_000, read: 0.98, static: 0.8, retries: 1 },
    goal: { maxError: 0.01, maxP99: 250, maxCost: 6_500, survive: ["cache", "service"] },
    start: { nodes: [users(), n("lb", "lb", C, R), n("service", "app", 2 * C, R, { instances: 10 }), n("db", "db", 3 * C, R)], edges: edges("users>lb lb>app app>db") },
    solution: {
      nodes: [users(), n("cdn", "cdn", C, R), n("blob", "files", 2 * C, 2 * R), n("lb", "lb", 2 * C, R),
        n("service", "app-1", 3 * C, 0, { instances: 24 }), n("service", "app-2", 3 * C, 2 * R, { instances: 24 }),
        n("cache", "cache-1", 4 * C, 0), n("cache", "cache-2", 4 * C, R),
        n("db", "db", 4 * C, 2 * R, { size: 4 })],
      edges: edges("users>cdn cdn>lb cdn>files lb>app-1 lb>app-2 app-1>cache-1 app-1>cache-2 app-2>cache-1 app-2>cache-2 app-1>db app-2>db"),
    },
  },
];

const rank = (c: Challenge) => LEVELS.findIndex((l) => l.name === c.level);
/** Easiest first, then the finale, then whole systems. */
export const CHALLENGES: Challenge[] = [...CORE.slice(0, -1), ...MORE].sort((a, b) => rank(a) - rank(b)).concat(CORE.slice(-1), REAL, AGENT);
/** Problems are listed, counted and continued within their own set. */
export type Group = "core" | "real" | "agents";
export const groupOf = (c: Challenge): Group => (c.agents ? "agents" : c.real ? "real" : "core");

/** Facts of the problem, not choices: changing these would dodge the question. */
const GIVEN = ["share", "fanout", "rate", "slow", "region", "steps", "readonly"] as const;
const isGiven = (n: SimNode) => (["client", "external", "model", "scheduler", "agent"] as Kind[]).includes(n.kind) || (n.fanout ?? 1) > 1;
const givenParts = (c: Challenge) => c.start.nodes.filter((x) => isGiven(x) || c.keep?.includes(x.id));
export const fixedIds = (c: Challenge) => givenParts(c).map((x) => x.id);
/** Names a part of the brief that the design has removed, unplugged or altered. */
export function missingPart(g: Graph, c: Challenge): string | null {
  for (const want of givenParts(c)) {
    const has = g.nodes.find((x) => x.id === want.id);
    const name = want.label ?? want.id;
    if (!has || GIVEN.some((k) => has[k] !== want[k])) return name;
    const source = want.kind === "client" || want.kind === "scheduler";
    if (!g.edges.some((e) => (source ? e.from : e.to) === want.id)) return name;
    if ((want.fanout ?? 1) > 1 && !g.edges.some((e) => e.from === want.id && (c.real || c.agents || g.nodes.some((x) => x.id === e.to && x.kind === "push")))) return name;
  }
  return null;
}

export const spikeAt = (t: number, factor = 1) => (t % 24 >= 8 && t % 24 < 16 ? factor : 1);

/** How slow a part is meant to be: as the brief has it, or not at all. */
export const meantSlow = (id: string, c?: Challenge) => (c && givenParts(c).find((x) => x.id === id)?.slow) || undefined;
/** Failures switched on while experimenting are not part of the design. */
export const repaired = (g: Graph, c?: Challenge): Graph => ({ ...g, nodes: g.nodes.map((x) => ({ ...x, dead: false, slow: meantSlow(x.id, c) })) });

export function grade(design: Graph, c: Challenge): Verdict {
  const g = standard(design);
  const dt = 0.1;
  let worstError = 0;
  let worstP99 = 0;
  let worstThrottle = 0;
  let cost = 0;
  // For whole systems, work done after the reply is watched the whole time, not just at the end.
  const fed = (x: SimNode) => (x.kind === "model" || x.kind === "external") && g.edges.some((e) => e.to === x.id && g.nodes.some((w) => w.id === e.from && w.kind === "worker"));
  const later = g.nodes.filter((x) => ["worker", "push", "warehouse", "agent", "human"].includes(x.kind) || (c.real && fed(x)));
  let lost: SimNode | undefined;
  const did = { seen: false, correct: 1, harm: 0, lost: 0, seconds: 0 };
  let s = initSim(g);
  for (let i = 0; i < 800; i++) {
    s = step(g, { ...c.traffic, rps: c.traffic.rps * spikeAt(s.t, c.spike) }, s, dt);
    if (s.t < 8) continue; // let queues and autoscaling settle
    worstError = Math.max(worstError, s.metrics.errorRate);
    worstP99 = Math.max(worstP99, s.metrics.p99);
    worstThrottle = Math.max(worstThrottle, s.metrics.throttled);
    cost = Math.max(cost, s.metrics.cost);
    const a = s.metrics.agents;
    if (a) Object.assign(did, { seen: true, correct: Math.min(did.correct, a.correct), harm: Math.max(did.harm, a.harm), lost: Math.max(did.lost, a.lost), seconds: Math.max(did.seconds, a.seconds) });
    if (c.real) lost ??= later.find((x) => s.nodes[x.id].in > 0 && s.nodes[x.id].ok < 0.99);
  }
  const { goal } = c;
  const checks: Check[] = [
    { label: `Errors under ${pct(goal.maxError)}`, actual: pct(worstError), pass: worstError <= goal.maxError },
    { label: `Slowest 1% under ${goal.maxP99} ms`, actual: worstP99 ? `${Math.round(worstP99)} ms` : "no traffic served", pass: worstP99 > 0 && worstP99 <= goal.maxP99 },
    { label: `Cost up to $${goal.maxCost.toLocaleString("en-US")} a month`, actual: `$${Math.round(cost).toLocaleString("en-US")}`, pass: cost <= goal.maxCost },
  ];
  if (goal.agent) {
    const { correct, harm, seconds } = goal.agent, idle = did.seen ? "" : "no agent is working";
    checks.push({ label: `At least ${pct(correct)} of tasks correct`, actual: idle || pct(did.correct), pass: did.seen && did.correct >= correct });
    if (harm !== undefined) checks.push({ label: `Harmful actions under ${pct(harm)}`, actual: idle || pct(did.harm), pass: did.seen && did.harm <= harm });
    if (seconds !== undefined) checks.push({ label: `A task takes under ${span(seconds)}`, actual: idle || span(did.seconds), pass: did.seen && did.seconds <= seconds });
    checks.push({ label: "Loses under 1% of tasks", actual: idle || pct(did.lost), pass: did.seen && did.lost < 0.01 });
  }
  // A gateway that rejects everyone would otherwise pass every other check.
  const maxThrottled = goal.maxThrottled ?? 0.01;
  if (goal.maxThrottled !== undefined || worstThrottle > maxThrottled)
    checks.push({ label: `Rejected requests under ${pct(maxThrottled)}`, actual: pct(worstThrottle), pass: worstThrottle <= maxThrottled });
  const gone = missingPart(g, c);
  if (gone) checks.push({ label: "Keeps every part of the brief", actual: `${gone} is missing or not connected`, pass: false });
  // Losing work after accepting it isn't success: queues must keep up on average.
  const batch = Math.max(0, ...g.nodes.map((x) => x.rate ?? 0));
  const behind = g.nodes.filter((x) => (x.kind === "queue" || x.kind === "stream") && s.nodes[x.id].queue > (g.edges.some((e) => e.from === x.id && g.nodes.some((a) => a.id === e.to && a.kind === "agent")) ? Math.max(10, s.nodes[x.id].in * 20) : Math.max(c.traffic.rps * 10, batch * 6)));
  if (behind.length) checks.push({ label: "Queues drain between bursts", actual: "backlog keeps growing", pass: false });

  // Work done after the reply still has to be done.
  lost ??= later.find((x) => s.nodes[x.id].in > 0 && s.nodes[x.id].ok < 0.99);
  if (lost) checks.push({ label: "Finishes its background work", actual: `${lost.label ?? lost.id} is losing it`, pass: false });

  for (const kind of goal.survive ?? []) {
    const victims = g.nodes.filter((x) => x.kind === kind);
    const spare = kind === "cache" || (kind === "db" && g.nodes.some((x) => x.kind === "nosql" && x.instances >= 3));
    if (!victims.length && goal.open && spare) {
      checks.push({ label: `Survives losing any ${kind === "db" ? "database machine" : kind}`, actual: kind === "db" ? "data is on several nodes" : "none to lose", pass: true });
      continue;
    }
    if (!victims.length) {
      checks.push({ label: `Survives losing any ${kind === "db" ? "database" : kind}`, actual: "none in the design", pass: false });
      continue;
    }
    const failed = victims.find((v) => {
      const hurt: Graph = { ...g, nodes: g.nodes.map((x) => (x.id === v.id ? { ...x, dead: true } : x)) };
      return settle(hurt, c.traffic, 20).metrics.errorRate > goal.maxError;
    });
    const name = kind === "service" ? "app server group" : KINDS[kind].name.toLowerCase();
    checks.push({ label: `Survives losing any ${name}`, actual: failed ? `fails without ${failed.label ?? failed.id}` : "yes", pass: !failed });
  }
  if (goal.regions) {
    const here = (x: SimNode, r: number) => !GLOBAL.includes(x.kind) && x.kind !== "client" && (x.region ?? 0) === r;
    const used = DEFAULT_WORLD.regions.map((_, r) => r).filter((r) => g.nodes.some((x) => here(x, r)));
    const failed = used.find((r) => settle({ ...g, nodes: g.nodes.map((x) => (here(x, r) ? { ...x, dead: true } : x)) }, c.traffic, 30).metrics.errorRate > goal.maxError);
    checks.push({ label: "Survives losing any region", actual: used.length < 2 ? "only one region" : failed === undefined ? "yes" : `fails without region ${DEFAULT_WORLD.regions[failed]}`, pass: used.length > 1 && failed === undefined });
  }
  if (goal.durable) {
    const bare = g.nodes.find((x) => (x.kind === "db" && !(x.sync && g.edges.some((e) => e.from === x.id && g.nodes.some((y) => y.id === e.to && y.kind === "replica")))) || (x.kind === "cache" && x.mode === "behind"));
    checks.push({ label: "Confirms a write only once two machines have it", actual: bare ? `${bare.label ?? bare.id} replies too early` : "yes", pass: !bare });
  }
  for (const d of c.drills ?? []) {
    const day = { ...g, nodes: g.nodes.map((x) => (d.ids?.includes(x.id) ? { ...x, ...d.set } : x)) };
    const { errorRate, throttled, agents: a } = settle(day, { ...c.traffic, ...d.traffic }, 30).metrics;
    // Turning people away only counts against a design that has no allowance for it.
    const bad = errorRate > goal.maxError ? `${pct(errorRate)} errors` : goal.maxThrottled === undefined && throttled > 0.01 ? `${pct(throttled)} rejected`
      : goal.agent && a && a.lost > 0.01 ? `${pct(a.lost)} of tasks lost` : goal.agent && a && a.correct < goal.agent.correct - 0.15 ? `${pct(a.correct)} of tasks correct` : goal.agent?.harm !== undefined && a && a.harm > goal.agent.harm * 2 ? `${pct(a.harm)} harmful` : "";
    checks.push({ label: d.name, actual: bad || "copes", pass: !bad });
  }
  return { pass: checks.every((k) => k.pass), checks };
}
