import { makeNode as n } from "./kinds";
import { CONCEPTS } from "./concepts";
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
  ...CONCEPTS,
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
  blog: {
    title: "Personal blog",
    traffic: mix(400, 0.99, 0.8),
    graph: {
      nodes: [n("client", "readers", 0, 0), n("cdn", "cdn", C, 0), n("service", "app", 2 * C, 0), n("db", "articles", 3 * C, 0)],
      edges: edges("readers>cdn cdn>app app>articles"),
    },
  },
  "todo-app": {
    title: "To-do list app",
    traffic: mix(300, 0.7, 0.1),
    graph: {
      nodes: [n("client", "users", 0, 0), n("service", "app", C, 0), n("db", "tasks", 2 * C, 0)],
      edges: edges("users>app app>tasks"),
    },
  },
  pastebin: {
    title: "Text sharing site",
    traffic: mix(500, 0.9, 0.5),
    graph: {
      nodes: [n("client", "users", 0, R / 2), n("service", "app", C, R / 2), n("db", "links-db", 2 * C, 0), n("blob", "texts", 2 * C, R)],
      edges: edges("users>app app>links-db app>texts"),
    },
  },
  poll: {
    title: "Live poll",
    traffic: mix(2_000, 0.3, 0),
    graph: {
      nodes: [
        n("client", "viewers", 0, R / 2), n("lb", "lb", C, R / 2), n("service", "app", 2 * C, R / 2, { instances: 4 }),
        n("cache", "totals", 3 * C, 0, { hit: 0.98 }), n("queue", "votes", 3 * C, R), n("worker", "counters", 4 * C, R, { instances: 4 }), n("db", "votes-db", 4 * C, 0),
      ],
      edges: edges("viewers>lb lb>app app>totals app>votes app>votes-db votes>counters counters>votes-db"),
    },
  },
  "photo-gallery": {
    title: "Photo gallery",
    traffic: mix(3_000, 0.97, 0.9),
    graph: {
      nodes: [
        n("client", "phones", 0, R), n("cdn", "cdn", C, R), n("service", "app", 2 * C, 0, { instances: 2 }), n("blob", "photos", 2 * C, 2 * R),
        n("db", "albums-db", 3 * C, 0), n("queue", "uploads", 3 * C, R), n("worker", "resize", 3 * C, 2 * R),
      ],
      edges: edges("phones>cdn cdn>app cdn>photos app>albums-db app>uploads uploads>resize resize>photos"),
    },
  },
  "weather-app": {
    title: "Weather app",
    traffic: mix(1_500, 1, 0.2),
    graph: {
      nodes: [
        n("client", "users", 0, R / 2), n("lb", "lb", C, R / 2), n("service", "app", 2 * C, R / 2, { instances: 3 }),
        n("cache", "forecasts", 3 * C, 0, { hit: 0.98 }), n("db", "provider", 3 * C, R),
      ],
      edges: edges("users>lb lb>app app>forecasts app>provider"),
    },
  },
  "small-shop": {
    title: "Small online shop",
    traffic: mix(500, 0.95, 0.5),
    graph: {
      nodes: [
        n("client", "shoppers", 0, R / 2), n("cdn", "cdn", C, R / 2), n("service", "shop", 2 * C, R / 2, { instances: 2 }),
        n("cache", "products", 3 * C, 0), n("db", "orders-db", 3 * C, R), n("replica", "standby", 4 * C, R),
      ],
      edges: edges("shoppers>cdn cdn>shop shop>products shop>orders-db orders-db>standby"),
    },
  },
  notifications: {
    title: "Notification system",
    traffic: mix(4_000, 0.1, 0),
    graph: {
      nodes: [
        n("client", "services", 0, R), n("gateway", "gateway", C, R, { limit: 8_000 }), n("service", "notify-api", 2 * C, R, { instances: 6 }), n("cache", "choices", 2 * C, 0),
        n("queue", "urgent", 3 * C, 0), n("queue", "bulk", 3 * C, 2 * R), n("worker", "urgent-send", 4 * C, 0, { instances: 5 }), n("worker", "bulk-send", 4 * C, 2 * R, { instances: 5 }),
        n("db", "sent-log", 4 * C, R, { size: 4 }),
      ],
      edges: edges("services>gateway gateway>notify-api notify-api>choices notify-api>urgent notify-api>bulk notify-api>sent-log urgent>urgent-send bulk>bulk-send urgent-send>sent-log bulk-send>sent-log"),
    },
  },
  leaderboard: {
    title: "Game leaderboard",
    traffic: mix(8_000, 0.6, 0),
    graph: {
      nodes: [
        n("client", "players", 0, R / 2), n("lb", "lb", C, R / 2), n("service", "scores", 2 * C, R / 2, { instances: 12 }),
        n("cache", "rankings", 3 * C, 0, { hit: 0.98 }), n("queue", "results", 3 * C, R), n("worker", "recorder", 4 * C, R, { instances: 9 }), n("db", "games-db", 4 * C, 0, { size: 2 }),
      ],
      edges: edges("players>lb lb>scores scores>rankings scores>results scores>games-db results>recorder recorder>games-db recorder>rankings"),
    },
  },
  "web-crawler": {
    title: "Web crawler",
    traffic: mix(1_500, 0, 0),
    graph: {
      nodes: [
        n("client", "new-links", 0, R), n("service", "scheduler", C, R, { instances: 3 }), n("queue", "frontier", 2 * C, R), n("worker", "fetchers", 3 * C, R, { instances: 5 }),
        n("cache", "seen", 4 * C, 0), n("db", "records", 4 * C, R), n("blob", "pages", 4 * C, 2 * R),
      ],
      edges: edges("new-links>scheduler scheduler>frontier frontier>fetchers fetchers>seen fetchers>records fetchers>pages"),
    },
  },
  "collaborative-editor": {
    title: "Collaborative editor",
    traffic: mix(6_000, 0.3, 0),
    graph: {
      nodes: [
        n("client", "editors", 0, R), n("lb", "lb", C, R), n("service", "doc-servers", 2 * C, R, { instances: 9 }), n("cache", "live-docs", 3 * C, 0),
        n("db", "ops-a", 3 * C, R, { size: 2 }), n("db", "ops-b", 3 * C, 2 * R, { size: 2 }),
      ],
      edges: edges("editors>lb lb>doc-servers doc-servers>live-docs doc-servers>ops-a doc-servers>ops-b"),
    },
  },
  "metrics-platform": {
    title: "Metrics and alerting",
    traffic: mix(30_000, 0.02, 0),
    graph: {
      nodes: [
        n("client", "servers", 0, R), n("lb", "lb", C, R), n("service", "collectors", 2 * C, R, { instances: 45 }), n("cache", "recent", 2 * C, 0),
        n("queue", "stream", 3 * C, R), n("worker", "writers-1", 3 * C, 0, { instances: 40 }), n("worker", "writers-2", 3 * C, 2 * R, { instances: 40 }),
        n("db", "series-a", 4 * C, 0, { size: 8 }), n("db", "series-b", 4 * C, R, { size: 8 }), n("db", "series-c", 4 * C, 2 * R, { size: 8 }),
      ],
      edges: edges("servers>lb lb>collectors collectors>recent collectors>stream collectors>series-b stream>writers-1 stream>writers-2 writers-1>series-a writers-1>series-b writers-1>series-c writers-2>series-a writers-2>series-b writers-2>series-c"),
    },
  },
  "stock-exchange": {
    title: "Stock exchange",
    traffic: mix(5_000, 0.5, 0),
    graph: {
      nodes: [
        n("client", "traders", 0, R), n("gateway", "risk-checks", C, R, { limit: 9_000 }), n("service", "order-entry", 2 * C, R, { instances: 8 }), n("cache", "prices", 3 * C, 0, { hit: 0.98 }),
        n("queue", "sequencer", 3 * C, 2 * R), n("worker", "matching", 4 * C, 2 * R, { instances: 7 }), n("db", "ledger", 4 * C, R, { size: 2 }),
      ],
      edges: edges("traders>risk-checks risk-checks>order-entry order-entry>prices order-entry>sequencer order-entry>ledger sequencer>matching matching>ledger matching>prices"),
    },
  },
  "key-value-store": {
    title: "Distributed key-value store",
    traffic: mix(20_000, 0.8, 0),
    graph: {
      nodes: [
        n("client", "clients", 0, R), n("lb", "lb", C, R), n("service", "router", 2 * C, R, { instances: 30 }),
        n("db", "node-a", 3 * C, 0, { size: 4 }), n("db", "node-b", 3 * C, R, { size: 4 }), n("db", "node-c", 3 * C, 2 * R, { size: 4 }),
      ],
      edges: edges("clients>lb lb>router router>node-a router>node-b router>node-c"),
    },
  },

  "nearby-places": {
    title: "Nearby places",
    traffic: mix(9_000, 0.98, 0.3),
    graph: {
      nodes: [
        n("client", "phones", 0, R), n("cdn", "cdn", C, R), n("lb", "lb", 2 * C, R), n("service", "search", 3 * C, R, { instances: 13 }), n("cache", "details", 4 * C, 0, { hit: 0.9 }),
        n("db", "places-db", 4 * C, R, { size: 2 }), n("replica", "copy-1", 5 * C, 0, { size: 2 }), n("replica", "copy-2", 5 * C, 2 * R, { size: 2 }), n("queue", "reviews", 3 * C, 2 * R), n("worker", "ratings", 4 * C, 2 * R, { instances: 2 }),
      ],
      edges: edges("phones>cdn cdn>lb lb>search search>details search>places-db search>copy-1 search>copy-2 places-db>copy-1 places-db>copy-2 search>reviews reviews>ratings ratings>places-db"),
    },
  },

  "hotel-booking": {
    title: "Hotel booking",
    traffic: mix(16_000, 0.99, 0.5),
    graph: {
      nodes: [
        n("client", "guests", 0, R), n("cdn", "cdn", C, R), n("lb", "lb", 2 * C, R), n("service", "booking", 3 * C, R, { instances: 14 }), n("search", "hotels", 4 * C, 0, { instances: 2 }),
        n("cache", "prices", 4 * C, R, { hit: 0.9 }), n("db", "inventory", 5 * C, R, { size: 2 }), n("replica", "standby", 5 * C, 2 * R, { size: 2 }), n("queue", "events", 3 * C, 2 * R), n("worker", "emails", 4 * C, 2 * R, { instances: 2 }),
      ],
      edges: edges("guests>cdn cdn>lb lb>booking booking>hotels booking>prices booking>inventory booking>standby inventory>standby booking>events events>emails"),
    },
  },

  "food-delivery": {
    title: "Food delivery",
    traffic: mix(12_000, 0.35, 0.1),
    graph: {
      nodes: [
        n("client", "apps", 0, R), n("lb", "lb", C, R), n("service", "orders", 2 * C, R, { instances: 20 }), n("cache", "menus", 3 * C, 0, { hit: 0.95 }), n("nosql", "order-store", 3 * C, R, { instances: 8 }),
        n("stream", "events", 3 * C, 2 * R, { instances: 2 }), n("worker", "dispatch", 4 * C, R, { instances: 30 }), n("worker", "positions", 4 * C, 2 * R, { instances: 30 }), n("cache", "couriers", 5 * C, 2 * R), n("push", "updates", 5 * C, R),
      ],
      edges: edges("apps>lb lb>orders orders>menus orders>order-store orders>events events>dispatch events>positions positions>couriers dispatch>updates"),
    },
  },

  "email-service": {
    title: "Email service",
    traffic: mix(6_000, 0.4, 0),
    graph: {
      nodes: [
        n("client", "mail", 0, R), n("lb", "lb", C, R), n("service", "mail-api", 2 * C, R, { instances: 10 }), n("cache", "inboxes", 3 * C, 0), n("nosql", "mailboxes", 4 * C, 0, { instances: 9 }),
        n("queue", "arrived", 3 * C, R), n("worker", "scanning", 4 * C, R, { instances: 14 }), n("blob", "bodies", 5 * C, 2 * R), n("search", "index", 5 * C, R, { instances: 3 }),
      ],
      edges: edges("mail>lb lb>mail-api mail-api>inboxes mail-api>mailboxes mail-api>arrived arrived>scanning scanning>mailboxes scanning>bodies scanning>index"),
    },
  },

  "ad-clicks": {
    title: "Ad click counting",
    traffic: mix(20_000, 0.02, 0),
    graph: {
      nodes: [
        n("client", "clicks", 0, R), n("lb", "lb", C, R), n("service", "click-api", 2 * C, R, { instances: 30 }), n("stream", "raw-clicks", 3 * C, R, { instances: 2 }),
        n("worker", "counting", 4 * C, 0, { instances: 56 }), n("nosql", "totals", 5 * C, 0, { instances: 16 }), n("warehouse", "history", 4 * C, 2 * R, { instances: 2 }),
      ],
      edges: edges("clicks>lb lb>click-api click-api>raw-clicks raw-clicks>counting raw-clicks>history counting>totals"),
    },
  },

  maps: {
    title: "Maps and directions",
    traffic: mix(110_000, 0.97, 0.94),
    graph: {
      nodes: [
        n("client", "phones", 0, R), n("cdn", "tiles-cdn", C, R, { hit: 0.96 }), n("blob", "tiles", 2 * C, 2 * R, { instances: 2 }), n("lb", "lb", 2 * C, 0), n("service", "routes", 3 * C, 0, { instances: 18 }),
        n("cache", "speeds", 4 * C, 0, { hit: 0.98 }), n("db", "roads", 5 * C, 0, { size: 4 }), n("stream", "positions", 3 * C, R), n("worker", "traffic", 4 * C, R, { instances: 14 }),
      ],
      edges: edges("phones>tiles-cdn tiles-cdn>tiles tiles-cdn>lb lb>routes routes>speeds routes>roads routes>positions positions>traffic traffic>speeds"),
    },
  },

  "web-search": {
    title: "Web search engine",
    traffic: mix(12_000, 1, 0),
    graph: {
      nodes: [
        n("client", "people", 0, R), n("lb", "lb", C, R), n("service", "front", 2 * C, R, { instances: 20 }), n("cache", "answers", 3 * C, 0, { hit: 0.6 }),
        n("search", "index-a", 3 * C, R, { instances: 3 }), n("search", "index-b", 3 * C, 2 * R, { instances: 3 }), n("nosql", "pages", 4 * C, R, { instances: 6 }),
      ],
      edges: edges("people>lb lb>front front>answers front>index-a front>index-b front>pages"),
    },
  },

  "ai-chat": {
    title: "AI chat assistant",
    traffic: mix(800, 0.9, 0),
    graph: {
      nodes: [
        n("client", "people", 0, R), n("gateway", "gateway", C, R, { limit: 2_000 }), n("service", "chat", 2 * C, R, { instances: 3, breaker: true }), n("cache", "answers", 3 * C, 0, { hit: 0.3 }),
        n("vector", "documents", 3 * C, R, { share: 0.3 }), n("model", "small-model", 3 * C, 2 * R, { instances: 14, share: 0.25 }), n("model", "large-model", 3 * C, 3 * R, { instances: 14, share: 0.25 }), n("db", "chats", 4 * C, R),
      ],
      edges: edges("people>gateway gateway>chat chat>answers chat>documents chat>small-model chat>large-model chat>chats"),
    },
  },

  "support-agent": {
    title: "Customer support agent",
    traffic: mix(100, 0.98, 0),
    graph: {
      nodes: [
        n("client", "customers", 0, R), n("lb", "lb", C, R), n("service", "desk", 2 * C, R), n("db", "tickets", 3 * C, 0), n("queue", "inbox", 3 * C, 2 * R), n("agent", "agent", 4 * C, 2 * R, { steps: 7, maxSteps: 20, check: true, instances: 2 }),
        n("router", "router", 5 * C, 0), n("model", "small", 6 * C, 0, { tier: "small" }), n("model", "large", 6 * C, R, { instances: 2 }), n("guard", "guardrail", 5 * C, R), n("tools", "tools", 5 * C, 2 * R), n("human", "approval", 5 * C, 3 * R, { instances: 12, share: 0.2 }),
        n("external", "orders", 6 * C, 2 * R), n("vector", "help-pages", 4 * C, 3 * R),
      ],
      edges: edges("customers>lb lb>desk desk>tickets desk>inbox inbox>agent agent>router router>small router>large agent>guardrail agent>tools agent>approval agent>help-pages tools>orders"),
    },
  },
  "coding-agent": {
    title: "Coding agent",
    traffic: mix(20, 0.98, 0),
    graph: {
      nodes: [
        n("client", "developers", 0, R), n("service", "app", C, R), n("db", "runs", 2 * C, 0), n("queue", "jobs", 2 * C, 2 * R), n("agent", "agent", 3 * C, 2 * R, { steps: 30, maxSteps: 90, check: true, instances: 2 }),
        n("model", "model", 4 * C, 0, { instances: 3 }), n("memory", "notes", 4 * C, R), n("guard", "guardrail", 4 * C, 2 * R), n("tools", "sandbox", 4 * C, 3 * R), n("human", "reviewer", 3 * C, 3 * R, { instances: 12, share: 1 }), n("blob", "repo", 5 * C, 3 * R),
      ],
      edges: edges("developers>app app>runs app>jobs jobs>agent agent>model agent>notes agent>guardrail agent>sandbox agent>reviewer sandbox>repo"),
    },
  },
  "research-agent": {
    title: "Deep research agent",
    traffic: mix(50, 0.99, 0),
    graph: {
      nodes: [
        n("client", "readers", 0, R), n("service", "app", C, R), n("db", "reports", 2 * C, 0), n("queue", "questions", 2 * C, 2 * R), n("agent", "lead", 3 * C, 2 * R, { steps: 4, maxSteps: 12, check: true, fanout: 3 }),
        n("queue", "parts", 4 * C, 2 * R), n("agent", "researchers", 5 * C, 2 * R, { steps: 5, maxSteps: 18, check: true, instances: 2 }), n("model", "model", 6 * C, 0, { instances: 3 }), n("guard", "guardrail", 6 * C, R), n("tools", "search", 6 * C, 2 * R, { readonly: true }), n("external", "web", 7 * C, 2 * R), n("vector", "documents", 6 * C, 3 * R),
      ],
      edges: edges("readers>app app>reports app>questions questions>lead lead>model lead>documents lead>parts parts>researchers researchers>model researchers>guardrail researchers>search researchers>documents search>web"),
    },
  },

  "online-judge": {
    title: "Coding contest site",
    traffic: mix(3_000, 0.95, 0.4),
    graph: {
      nodes: [
        n("client", "coders", 0, R), n("lb", "lb", C, R), n("service", "contest", 2 * C, R, { instances: 5 }), n("cache", "scoreboard", 3 * C, 0), n("db", "results", 4 * C, R),
        n("queue", "submissions", 3 * C, 2 * R), n("worker", "runners", 4 * C, 2 * R, { instances: 8 }),
      ],
      edges: edges("coders>lb lb>contest contest>scoreboard contest>results contest>submissions submissions>runners runners>results runners>scoreboard"),
    },
  },
} satisfies Record<string, Preset>;

export type PresetId = keyof typeof PRESETS;
export const isPreset = (s: string): s is PresetId => Object.hasOwn(PRESETS, s);
