import { makeNode as n } from "./kinds";
import type { Graph, Traffic } from "./types";

export interface Preset {
  title: string;
  graph: Graph;
  traffic: Traffic;
}

const edges = (s: string) =>
  s.trim().split(/\s+/).map((p) => {
    const [from, to] = p.split(">");
    return { from, to };
  });
const mix = (rps: number, read = 0.9, stat = 0.2, retries = 0): Traffic => ({ rps, read, static: stat, retries });
const C = 200; // column step
const R = 110; // row step

export const PRESETS = {
  "single-server": {
    title: "One server, one database",
    traffic: mix(700),
    graph: {
      nodes: [n("client", "users", 0, R), n("service", "app", C, R), n("db", "db", 2 * C, R)],
      edges: edges("users>app app>db"),
    },
  },
  "load-balanced": {
    title: "Load balancer over three servers",
    traffic: mix(2_400),
    graph: {
      nodes: [
        n("client", "users", 0, R), n("lb", "lb", C, R),
        n("service", "app-1", 2 * C, 0), n("service", "app-2", 2 * C, R), n("service", "app-3", 2 * C, 2 * R),
        n("db", "db", 3 * C, R),
      ],
      edges: edges("users>lb lb>app-1 lb>app-2 lb>app-3 app-1>db app-2>db app-3>db"),
    },
  },
  "cache-aside": {
    title: "Cache in front of the database",
    traffic: mix(12_000, 0.95),
    graph: {
      nodes: [
        n("client", "users", 0, R / 2), n("lb", "lb", C, R / 2), n("service", "app", 2 * C, R / 2, { instances: 16 }),
        n("cache", "cache", 3 * C, 0), n("db", "db", 3 * C, R),
      ],
      edges: edges("users>lb lb>app app>cache app>db"),
    },
  },
  replication: {
    title: "Primary with two read replicas",
    traffic: mix(7_000, 0.93),
    graph: {
      nodes: [
        n("client", "users", 0, R), n("lb", "lb", C, R), n("service", "app", 2 * C, R, { instances: 12 }),
        n("db", "primary", 3 * C, 0), n("replica", "replica-1", 4 * C, R), n("replica", "replica-2", 3 * C, 2 * R),
      ],
      edges: edges("users>lb lb>app app>primary app>replica-1 app>replica-2 primary>replica-1 primary>replica-2"),
    },
  },
  sharding: {
    title: "Writes split across three shards",
    traffic: mix(8_000, 0.4),
    graph: {
      nodes: [
        n("client", "users", 0, R), n("lb", "lb", C, R), n("service", "app", 2 * C, R, { instances: 12 }),
        n("db", "shard-a", 3 * C, 0, { size: 2 }), n("db", "shard-b", 3 * C, R, { size: 2 }), n("db", "shard-c", 3 * C, 2 * R, { size: 2 }),
      ],
      edges: edges("users>lb lb>app app>shard-a app>shard-b app>shard-c"),
    },
  },
  "async-queue": {
    title: "Writes buffered by a queue",
    traffic: mix(2_400, 0.5),
    graph: {
      nodes: [
        n("client", "users", 0, R / 2), n("lb", "lb", C, R / 2), n("service", "app", 2 * C, R / 2, { instances: 6 }),
        n("queue", "queue", 3 * C, 0), n("worker", "workers", 4 * C, 0, { instances: 4 }), n("db", "db", 4 * C, R),
      ],
      edges: edges("users>lb lb>app app>queue app>db queue>workers workers>db"),
    },
  },
  "cdn-origin": {
    title: "CDN absorbing static traffic",
    traffic: mix(15_000, 0.97, 0.85),
    graph: {
      nodes: [
        n("client", "users", 0, R / 2), n("cdn", "cdn", C, R / 2), n("lb", "lb", 2 * C, 0), n("blob", "files", 2 * C, R),
        n("service", "app", 3 * C, 0, { instances: 6 }), n("db", "db", 4 * C, 0),
      ],
      edges: edges("users>cdn cdn>lb cdn>files lb>app app>db"),
    },
  },
  "rate-limited": {
    title: "Gateway shedding excess load",
    traffic: mix(6_000, 0.8, 0.1, 2),
    graph: {
      nodes: [
        n("client", "users", 0, 0), n("gateway", "gateway", C, 0, { limit: 3_500 }),
        n("service", "app", 2 * C, 0, { instances: 5 }), n("db", "db", 3 * C, 0, { size: 2 }),
      ],
      edges: edges("users>gateway gateway>app app>db"),
    },
  },
  microservices: {
    title: "A request that fans out",
    traffic: mix(2_500, 0.85, 0),
    graph: {
      nodes: [
        n("client", "users", 0, R), n("gateway", "gateway", C, R, { limit: 8_000 }), n("service", "orders", 2 * C, R, { instances: 5 }),
        n("service", "pricing", 3 * C, 0, { instances: 4 }), n("service", "stock", 3 * C, 2 * R, { instances: 4 }),
        n("db", "orders-db", 3 * C, R), n("cache", "price-cache", 4 * C, 0), n("db", "stock-db", 4 * C, 2 * R),
      ],
      edges: edges("users>gateway gateway>orders orders>pricing orders>stock orders>orders-db pricing>price-cache pricing>stock-db stock>stock-db"),
    },
  },
  "url-shortener": {
    title: "URL shortener",
    traffic: mix(40_000, 0.99, 0),
    graph: {
      nodes: [
        n("client", "users", 0, R), n("lb", "lb", C, R), n("service", "redirect", 2 * C, R, { instances: 55 }),
        n("cache", "links-cache", 3 * C, 0, { hit: 0.95 }), n("db", "links-db", 3 * C, R), n("replica", "replica", 4 * C, R),
      ],
      edges: edges("users>lb lb>redirect redirect>links-cache redirect>links-db redirect>replica links-db>replica"),
    },
  },
  "news-feed": {
    title: "News feed",
    traffic: mix(30_000, 0.95, 0.3),
    graph: {
      nodes: [
        n("client", "users", 0, R), n("cdn", "cdn", C, R), n("lb", "lb", 2 * C, 0), n("blob", "media", 2 * C, 2 * R),
        n("service", "feed-api", 3 * C, 0, { instances: 36 }), n("cache", "timelines", 4 * C, 0, { hit: 0.97 }),
        n("queue", "fan-out", 4 * C, R), n("db", "posts-db", 3 * C, R, { size: 2 }), n("worker", "writers", 4 * C, 2 * R, { instances: 6 }),
      ],
      edges: edges("users>cdn cdn>lb cdn>media lb>feed-api feed-api>timelines feed-api>fan-out feed-api>posts-db fan-out>writers writers>timelines writers>posts-db"),
    },
  },
  chat: {
    title: "Chat",
    traffic: mix(15_000, 0.4, 0),
    graph: {
      nodes: [
        n("client", "users", 0, R), n("lb", "lb", C, R), n("service", "sockets", 2 * C, R, { instances: 24 }),
        n("cache", "presence", 3 * C, 0), n("queue", "messages", 3 * C, 2 * R), n("worker", "delivery", 4 * C, 2 * R, { instances: 26 }),
        n("db", "log-a", 4 * C, 0, { size: 4 }), n("db", "log-b", 4 * C, R, { size: 4 }),
      ],
      edges: edges("users>lb lb>sockets sockets>presence sockets>messages sockets>log-a sockets>log-b messages>delivery delivery>log-a delivery>log-b"),
    },
  },
  video: {
    title: "Video streaming",
    traffic: mix(120_000, 0.995, 0.93),
    graph: {
      nodes: [
        n("client", "viewers", 0, R), n("cdn", "cdn", C, R, { hit: 0.97 }), n("blob", "segments", 2 * C, 2 * R), n("lb", "lb", 2 * C, 0),
        n("service", "catalog", 3 * C, 0, { instances: 14 }), n("cache", "metadata", 4 * C, 0), n("db", "videos-db", 4 * C, R),
        n("queue", "uploads", 3 * C, R), n("worker", "transcode", 3 * C, 2 * R, { instances: 4 }),
      ],
      edges: edges("viewers>cdn cdn>segments cdn>lb lb>catalog catalog>metadata catalog>videos-db catalog>uploads uploads>transcode transcode>segments transcode>videos-db"),
    },
  },
  "ride-hailing": {
    title: "Ride hailing",
    traffic: mix(18_000, 0.35, 0),
    graph: {
      nodes: [
        n("client", "phones", 0, R), n("gateway", "gateway", C, R, { limit: 25_000, instances: 2 }), n("service", "location", 2 * C, R, { instances: 28 }),
        n("cache", "geo-index", 3 * C, 0, { hit: 0.96 }), n("queue", "pings", 3 * C, 2 * R), n("worker", "matching", 4 * C, 2 * R, { instances: 30 }),
        n("db", "trips-db", 4 * C, R, { size: 8 }),
      ],
      edges: edges("phones>gateway gateway>location location>geo-index location>pings location>trips-db pings>matching matching>geo-index matching>trips-db"),
    },
  },
  ticketing: {
    title: "Ticket sales",
    traffic: mix(25_000, 0.92, 0.5),
    graph: {
      nodes: [
        n("client", "fans", 0, R), n("cdn", "cdn", C, R), n("gateway", "waiting-room", 2 * C, R, { limit: 9_000 }),
        n("service", "booking", 3 * C, R, { instances: 14 }), n("cache", "seat-map", 4 * C, 0), n("db", "seats-db", 4 * C, R, { size: 2 }),
        n("queue", "orders", 3 * C, 2 * R), n("worker", "payments", 4 * C, 2 * R, { instances: 5 }),
      ],
      edges: edges("fans>cdn cdn>waiting-room waiting-room>booking booking>seat-map booking>seats-db booking>orders orders>payments payments>seats-db"),
    },
  },
  typeahead: {
    title: "Search autocomplete",
    traffic: mix(50_000, 0.99, 0),
    graph: {
      nodes: [
        n("client", "users", 0, R / 2), n("lb", "lb", C, R / 2, { instances: 2 }), n("service", "suggest", 2 * C, R / 2, { instances: 60 }),
        n("cache", "prefixes", 3 * C, 0, { hit: 0.98 }), n("db", "phrases-db", 3 * C, R),
      ],
      edges: edges("users>lb lb>suggest suggest>prefixes suggest>phrases-db"),
    },
  },
  payments: {
    title: "Payments",
    traffic: mix(2_000, 0.5, 0),
    graph: {
      nodes: [
        n("client", "merchants", 0, R / 2), n("gateway", "gateway", C, R / 2, { limit: 6_000 }), n("service", "payments", 2 * C, R / 2, { instances: 4 }),
        n("db", "ledger", 3 * C, 0, { size: 2 }), n("replica", "standby", 4 * C, 0, { size: 2 }), n("cache", "idempotency", 3 * C, R),
      ],
      edges: edges("merchants>gateway gateway>payments payments>ledger payments>idempotency ledger>standby"),
    },
  },
  "file-sync": {
    title: "File storage and sync",
    traffic: mix(12_000, 0.8, 0.6),
    graph: {
      nodes: [
        n("client", "devices", 0, R), n("cdn", "cdn", C, R, { hit: 0.6 }), n("blob", "chunks", 2 * C, 2 * R), n("lb", "lb", 2 * C, 0),
        n("service", "metadata", 3 * C, 0, { instances: 12 }), n("cache", "file-tree", 4 * C, 0), n("db", "files-db", 4 * C, R, { size: 2 }),
        n("queue", "changes", 3 * C, R), n("worker", "notify", 3 * C, 2 * R, { instances: 6 }),
      ],
      edges: edges("devices>cdn cdn>chunks cdn>lb lb>metadata metadata>file-tree metadata>files-db metadata>changes changes>notify notify>files-db"),
    },
  },
} satisfies Record<string, Preset>;

export type PresetId = keyof typeof PRESETS;
export const isPreset = (s: string): s is PresetId => s in PRESETS;
