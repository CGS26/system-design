import { makeNode as n } from "./kinds";
import type { Graph, Traffic } from "./types";

/** One idea per design, for the playground's library and the lessons. */
const edges = (s: string) => s.trim().split(/\s+/).map((p) => ({ from: p.split(">")[0], to: p.split(">")[1] }));
const mix = (rps: number, read = 0.9, stat = 0.2, more: Partial<Traffic> = {}): Traffic => ({ rps, read, static: stat, retries: 0, ...more });
const C = 200, R = 110;
const users = (y = R) => n("client", "users", 0, y);
interface Concept { title: string; about: string; graph: Graph; traffic: Traffic }

export const CONCEPTS = {
  "two-regions": {
    title: "Two regions", about: "DNS splits users between two regions. Lose one and the other carries on once DNS answers expire.",
    traffic: mix(4_000, 0.9, 0),
    graph: {
      nodes: [users(), n("dns", "dns", C, R),
        n("lb", "lb-a", 2 * C, 0), n("service", "app-a", 3 * C, 0, { instances: 6 }), n("db", "primary", 4 * C, 0, { size: 2 }),
        n("lb", "lb-b", 2 * C, 2 * R, { region: 1 }), n("service", "app-b", 3 * C, 2 * R, { instances: 6, region: 1 }), n("replica", "replica-b", 4 * C, 2 * R, { size: 2, region: 1 })],
      edges: edges("users>dns dns>lb-a dns>lb-b lb-a>app-a lb-b>app-b app-a>primary app-b>primary app-a>replica-b app-b>replica-b primary>replica-b"),
    },
  },
  "event-backbone": {
    title: "One event, many readers", about: "An order is written once to a stream. Email, search and analytics each read it at their own pace.",
    traffic: mix(3_000, 0.7, 0),
    graph: {
      nodes: [users(), n("lb", "lb", C, R), n("service", "orders", 2 * C, R, { instances: 5 }), n("db", "orders-db", 3 * C, 0, { size: 2 }), n("stream", "events", 3 * C, 2 * R),
        n("worker", "email", 4 * C, R, { instances: 4 }), n("worker", "indexer", 4 * C, 2 * R, { instances: 4 }), n("warehouse", "warehouse", 4 * C, 3 * R), n("push", "sender", 5 * C, R), n("search", "search", 5 * C, 2 * R)],
      edges: edges("users>lb lb>orders orders>orders-db orders>events events>email events>indexer events>warehouse email>sender indexer>search"),
    },
  },
  "change-capture": {
    title: "Change data capture", about: "Services write only to the database. A stream of its changes keeps search and the warehouse in step.",
    traffic: mix(3_500, 0.8, 0),
    graph: {
      nodes: [users(), n("lb", "lb", C, R), n("service", "app", 2 * C, R, { instances: 6 }), n("db", "primary", 3 * C, R, { size: 2 }), n("stream", "changes", 4 * C, R),
        n("worker", "indexer", 5 * C, 0, { instances: 3 }), n("warehouse", "warehouse", 5 * C, 2 * R), n("search", "search", 6 * C, 0)],
      edges: edges("users>lb lb>app app>primary primary>changes changes>indexer changes>warehouse indexer>search"),
    },
  },
  "split-read-write": {
    title: "Separate reads and writes", about: "One service takes commands, another answers questions from a store shaped for reading. This is CQRS.",
    traffic: mix(6_000, 0.9, 0),
    graph: {
      nodes: [users(), n("gateway", "gateway", C, R, { limit: 12_000 }), n("service", "queries", 2 * C, 0, { instances: 10 }), n("service", "commands", 2 * C, 2 * R, { instances: 5 }),
        n("nosql", "read-store", 3 * C, 0), n("db", "write-db", 3 * C, 2 * R, { size: 2 }), n("stream", "events", 4 * C, 2 * R), n("worker", "projector", 4 * C, R, { instances: 4 }), n("nosql", "views", 5 * C, R)],
      edges: edges("users>gateway gateway>queries gateway>commands queries>read-store commands>write-db write-db>events events>projector projector>views"),
    },
  },
  "serverless-app": {
    title: "Serverless", about: "No servers to size. Watch the cost follow the traffic, and look for cold starts when it jumps.",
    traffic: mix(400, 0.8, 0.4),
    graph: {
      nodes: [users(), n("cdn", "cdn", C, R), n("gateway", "gateway", 2 * C, R, { limit: 10_000 }), n("fn", "functions", 3 * C, R, { instances: 200 }), n("nosql", "table", 4 * C, 0, { instances: 3 }), n("blob", "files", 2 * C, 2 * R), n("queue", "jobs", 4 * C, 2 * R), n("fn", "job-runner", 5 * C, 2 * R)],
      edges: edges("users>cdn cdn>gateway cdn>files gateway>functions functions>table functions>jobs jobs>job-runner job-runner>table"),
    },
  },
  "ai-assistant": {
    title: "AI assistant with documents", about: "Finds the right documents, then asks a model. The cache of past answers is what keeps the GPU bill sane.",
    traffic: mix(600, 0.95, 0),
    graph: {
      nodes: [users(), n("gateway", "gateway", C, R, { limit: 2_000 }), n("service", "assistant", 2 * C, R, { instances: 2, breaker: true }), n("cache", "answers", 3 * C, 0, { hit: 0.4 }), n("vector", "documents", 3 * C, R, { share: 0.2 }), n("model", "model", 3 * C, 2 * R, { instances: 6, share: 0.2 }), n("db", "chats", 3 * C, 3 * R)],
      edges: edges("users>gateway gateway>assistant assistant>answers assistant>documents assistant>model assistant>chats"),
    },
  },
  "under-attack": {
    title: "Under attack", about: "Twenty thousand junk requests a second arrive with the real ones. Remove the firewall and see what they hit.",
    traffic: mix(3_000, 0.9, 0.3, { attack: 20_000 }),
    graph: {
      nodes: [users(), n("waf", "firewall", C, R), n("gateway", "gateway", 2 * C, R, { limit: 6_000 }), n("service", "app", 3 * C, R, { instances: 6 }), n("cache", "cache", 4 * C, 0), n("db", "db", 4 * C, 2 * R)],
      edges: edges("users>firewall firewall>gateway gateway>app app>cache app>db"),
    },
  },
  "circuit-breaker": {
    title: "Circuit breaker", about: "Take the payment provider or recommendations down. The shop keeps selling, with a few things missing.",
    traffic: mix(2_000, 0.9, 0.2),
    graph: {
      nodes: [users(), n("lb", "lb", C, R), n("service", "shop", 2 * C, R, { instances: 4, breaker: true }), n("cache", "cache", 3 * C, 0), n("db", "db", 3 * C, R), n("service", "suggestions", 3 * C, 2 * R, { instances: 4 }), n("external", "payments", 3 * C, 3 * R)],
      edges: edges("users>lb lb>shop shop>cache shop>db shop>suggestions shop>payments"),
    },
  },
  "write-behind": {
    title: "Write-behind cache", about: "Counters go to memory and are merged before they reach the database. Fast, and a crash loses the last few seconds.",
    traffic: mix(9_000, 0.3, 0),
    graph: {
      nodes: [users(), n("lb", "lb", C, R), n("service", "counters", 2 * C, R, { instances: 12 }), n("cache", "memory", 3 * C, 0, { mode: "behind" }), n("db", "db", 3 * C, 2 * R)],
      edges: edges("users>lb lb>counters counters>memory counters>db"),
    },
  },
  "wide-writes": {
    title: "Key-value store at scale", about: "Heavy writes with no single primary. Add nodes and the write limit goes up with them.",
    traffic: mix(20_000, 0.4, 0),
    graph: {
      nodes: [users(), n("lb", "lb", C, R), n("service", "app", 2 * C, R, { instances: 26 }), n("nosql", "table", 3 * C, R, { instances: 10 })],
      edges: edges("users>lb lb>app app>table"),
    },
  },
  "live-chat": {
    title: "Live connections", about: "Users hold a connection open. One message becomes fifty deliveries on the way out.",
    traffic: mix(4_000, 0.8, 0),
    graph: {
      nodes: [users(), n("socket", "sockets", C, R, { instances: 2 }), n("service", "chat", 2 * C, R, { instances: 6 }), n("nosql", "messages", 3 * C, 0), n("stream", "outbox", 3 * C, 2 * R), n("worker", "fan-out", 4 * C, 2 * R, { instances: 3, fanout: 50 }), n("push", "delivery", 5 * C, 2 * R, { instances: 3 })],
      edges: edges("users>sockets sockets>chat chat>messages chat>outbox outbox>fan-out fan-out>delivery"),
    },
  },
  "nightly-jobs": {
    title: "Batch jobs beside live traffic", about: "A scheduler drops a pile of work every so often. The queue lets a few workers chew through it quietly.",
    traffic: mix(2_000, 0.9, 0.1),
    graph: {
      nodes: [users(0), n("lb", "lb", C, 0), n("service", "app", 2 * C, 0, { instances: 4 }), n("db", "db", 4 * C, 0, { size: 2 }), n("scheduler", "nightly", 0, 2 * R, { rate: 3_000 }), n("queue", "jobs", 2 * C, 2 * R), n("worker", "batch", 3 * C, 2 * R, { instances: 3 })],
      edges: edges("users>lb lb>app app>db nightly>jobs jobs>batch batch>db"),
    },
  },
  "signed-in": {
    title: "Sign-in and locks", about: "Every request needs the identity service and every write needs a lock. Take either down to see how much depends on it.",
    traffic: mix(3_000, 0.85, 0),
    graph: {
      nodes: [users(), n("gateway", "gateway", C, R, { limit: 8_000 }), n("auth", "identity", 2 * C, 0), n("service", "app", 2 * C, R, { instances: 5 }), n("coord", "locks", 3 * C, 0), n("db", "db", 3 * C, R, { size: 2 }), n("monitor", "monitoring", 3 * C, 2 * R)],
      edges: edges("users>gateway gateway>identity gateway>app app>locks app>db app>monitoring"),
    },
  },
} satisfies Record<string, Concept>;
