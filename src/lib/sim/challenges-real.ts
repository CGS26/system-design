import { makeNode as n } from "./kinds";
import type { Challenge } from "./challenges";

const C = 200, R = 110;
const edges = (s: string) => s.trim().split(/\s+/).map((p) => ({ from: p.split(">")[0], to: p.split(">")[1] }));

/** Whole systems with several problems at once. Each is also tested on its bad days. */
export const REAL: Challenge[] = [
  {
    id: "friday-night", title: "Friday night food delivery", level: "Advanced", lesson: "putting-it-together", real: true,
    brief: "At 8 pm on Friday traffic jumps to four times normal. Menus are mostly photos. One order in five pays by card, through a provider you don't control. Every order must reach the customer, the kitchen and a courier by phone, and today nothing feeds the part that does it.",
    hint: "Take it in order. Get the photos off your servers. Give menus a cache, and a second one for the day the first dies. Publish orders to a stream for the notifier. Then ask what the app should do when the card provider stops answering.",
    traffic: { rps: 6_000, read: 0.9, static: 0.5, retries: 1 }, spike: 4,
    goal: { maxError: 0.01, maxP99: 700, maxCost: 5_500, survive: ["service", "cache", "db"] },
    keep: ["notify"],
    drills: [
      { name: "Card provider is 20 times slower", ids: ["cards"], set: { slow: 20 } },
      { name: "Card provider is down", ids: ["cards"], set: { dead: true } },
    ],
    start: {
      nodes: [n("client", "hungry", 0, R), n("lb", "lb", C, R), n("service", "orders", 2 * C, R, { instances: 12 }), n("db", "db", 3 * C, 0), n("external", "cards", 3 * C, R, { share: 0.2 }), n("worker", "notify", 4 * C, 2 * R, { fanout: 3 }), n("push", "phones", 5 * C, 2 * R)],
      edges: edges("hungry>lb lb>orders orders>db orders>cards notify>phones"),
    },
    solution: {
      nodes: [n("client", "hungry", 0, R), n("cdn", "cdn", C, R), n("blob", "photos", 2 * C, 3 * R), n("lb", "lb", 2 * C, R),
        n("service", "orders-1", 3 * C, 0, { instances: 9, breaker: true }), n("service", "orders-2", 3 * C, 2 * R, { instances: 9, breaker: true }),
        n("cache", "menus-1", 4 * C, -R), n("cache", "menus-2", 4 * C, 0), n("db", "db", 4 * C, R, { size: 2 }), n("replica", "standby", 5 * C, R, { size: 2 }), n("external", "cards", 4 * C, 2 * R, { share: 0.2 }),
        n("stream", "placed", 4 * C, 3 * R), n("worker", "notify", 5 * C, 3 * R, { fanout: 3, instances: 6 }), n("push", "phones", 6 * C, 3 * R)],
      edges: edges("hungry>cdn cdn>photos cdn>lb lb>orders-1 lb>orders-2 orders-1>menus-1 orders-1>menus-2 orders-2>menus-1 orders-2>menus-2 orders-1>db orders-2>db orders-1>standby orders-2>standby db>standby orders-1>cards orders-2>cards orders-1>placed orders-2>placed placed>notify notify>phones"),
    },
  },
  {
    id: "stadium-tour", title: "The stadium tour goes on sale", level: "Advanced", lesson: "rate-limiting", real: true,
    brief: "40,000 fans a second and 100,000 bot requests want the same seats. A lock service makes sure no seat is sold twice, and it manages 3,000 holds a second at most. You can't sell faster than that, so some fans must wait. Decide who, and keep everything else quick.",
    hint: "Work backwards from the lock. Drop bots before anything counts them, serve the pictures from the edge, then set the gateway's limit so that the holds getting through stay under 3,000. A fan who is told to wait is not an error.",
    traffic: { rps: 40_000, read: 0.9, static: 0.7, retries: 1, attack: 100_000 },
    goal: { maxError: 0.01, maxP99: 800, maxCost: 4_200, maxThrottled: 0.2, survive: ["service"] },
    keep: ["seat-locks"],
    drills: [
      { name: "Twice as many bots", traffic: { attack: 200_000 } },
      { name: "Payment provider is 20 times slower", ids: ["payments"], set: { slow: 20 } },
    ],
    start: {
      nodes: [n("client", "fans", 0, R), n("gateway", "gateway", C, R, { limit: 20_000 }), n("service", "booking", 2 * C, R, { instances: 20 }), n("coord", "seat-locks", 3 * C, 0), n("db", "seats", 3 * C, R), n("external", "payments", 3 * C, 2 * R, { share: 0.15 })],
      edges: edges("fans>gateway gateway>booking booking>seat-locks booking>seats booking>payments"),
    },
    solution: {
      nodes: [n("client", "fans", 0, R), n("cdn", "cdn", C, 0), n("blob", "pictures", 2 * C, 0), n("waf", "firewall", C, 2 * R, { instances: 2 }), n("gateway", "waiting-room", 2 * C, 2 * R, { limit: 10_000 }),
        n("lb", "lb", 3 * C, 2 * R), n("service", "booking-1", 4 * C, R, { instances: 13, breaker: true }), n("service", "booking-2", 4 * C, 3 * R, { instances: 13, breaker: true }),
        n("coord", "seat-locks", 5 * C, 0), n("cache", "seat-map", 5 * C, R), n("db", "seats", 5 * C, 2 * R, { size: 2 }), n("external", "payments", 5 * C, 3 * R, { share: 0.15 })],
      edges: edges("fans>cdn cdn>pictures fans>firewall firewall>waiting-room waiting-room>lb lb>booking-1 lb>booking-2 booking-1>seat-locks booking-2>seat-locks booking-1>seat-map booking-2>seat-map booking-1>seats booking-2>seats booking-1>payments booking-2>payments"),
    },
  },
  {
    id: "premiere-night", title: "Premiere night", level: "Advanced", lesson: "media", real: true,
    brief: "A video service streams a premiere to the world: 200,000 requests a second, nearly all of them video. We will switch off each CDN you use, one at a time. Meanwhile creators keep uploading, and every upload must be converted into six sizes. That converter exists, but nothing is connected to it.",
    hint: "One CDN is a single point of failure, so use two and let something choose between them. Each must be able to carry everyone alone. Uploads can wait their turn, viewers can't.",
    traffic: { rps: 200_000, read: 0.999, static: 0.97, retries: 1 },
    goal: { maxError: 0.01, maxP99: 300, maxCost: 4_200, survive: ["cdn", "service"] },
    keep: ["converter"],
    drills: [{ name: "Three times as many uploads", traffic: { read: 0.997 } }],
    start: {
      nodes: [n("client", "viewers", 0, R), n("cdn", "cdn", C, R), n("lb", "lb", 2 * C, R), n("service", "api", 3 * C, R, { instances: 14 }), n("db", "catalogue", 4 * C, R), n("blob", "videos", 5 * C, 3 * R), n("worker", "converter", 4 * C, 3 * R, { fanout: 6 })],
      edges: edges("viewers>cdn cdn>lb lb>api api>catalogue converter>videos"),
    },
    solution: {
      nodes: [n("client", "viewers", 0, R), n("dns", "dns", C, R), n("cdn", "cdn-1", 2 * C, 0, { instances: 2 }), n("cdn", "cdn-2", 2 * C, R, { instances: 2 }), n("blob", "videos", 5 * C, 3 * R, { instances: 3 }),
        n("lb", "lb", 2 * C, 2 * R), n("service", "api-1", 3 * C, 2 * R, { instances: 9 }), n("service", "api-2", 3 * C, 3 * R, { instances: 9 }), n("cache", "details", 4 * C, R), n("db", "catalogue", 5 * C, 2 * R),
        n("stream", "uploads", 4 * C, 4 * R), n("worker", "converter", 5 * C, 4 * R, { fanout: 6, instances: 2 })],
      edges: edges("viewers>dns dns>cdn-1 dns>cdn-2 dns>lb cdn-1>videos cdn-2>videos lb>api-1 lb>api-2 api-1>details api-2>details api-1>catalogue api-2>catalogue api-1>uploads api-2>uploads uploads>converter converter>videos"),
    },
  },
  {
    id: "every-driver", title: "Every driver, every four seconds", level: "Advanced", lesson: "geospatial", real: true,
    brief: "A ride-hailing app keeps an open connection to every phone. Drivers report where they are all day, so 28,000 of its 40,000 requests a second are writes. A position is stale after four seconds, so losing one hardly matters. Losing the service does. Travel times come from an outside maps company.",
    hint: "Most positions are overwritten before anybody reads them. What if only the latest one reached the database? You need two of whatever holds them, and a store that spreads its writes over several nodes.",
    traffic: { rps: 40_000, read: 0.3, static: 0, retries: 1 },
    goal: { maxError: 0.01, maxP99: 600, maxCost: 9_200, survive: ["service", "cache", "db", "socket"], open: true },
    drills: [
      { name: "Maps company is down", ids: ["maps"], set: { dead: true } },
      { name: "New Year’s Eve, 50% more traffic", traffic: { rps: 60_000 } },
    ],
    start: {
      nodes: [n("client", "phones", 0, R), n("socket", "sockets", C, R, { instances: 2 }), n("service", "rides", 2 * C, R, { instances: 45 }), n("db", "positions", 3 * C, R, { size: 8 }), n("external", "maps", 3 * C, 2 * R, { share: 0.01 })],
      edges: edges("phones>sockets sockets>rides rides>positions rides>maps"),
    },
    solution: {
      nodes: [n("client", "phones", 0, R), n("lb", "lb", C, R, { instances: 2 }), n("socket", "sockets-1", 2 * C, 0, { instances: 3 }), n("socket", "sockets-2", 2 * C, 2 * R, { instances: 3 }),
        n("service", "rides-1", 3 * C, 0, { instances: 45, breaker: true }), n("service", "rides-2", 3 * C, 2 * R, { instances: 45, breaker: true }),
        n("cache", "latest-1", 4 * C, -R, { mode: "behind" }), n("cache", "latest-2", 4 * C, 0, { mode: "behind" }), n("nosql", "positions", 4 * C, R, { instances: 6 }), n("external", "maps", 4 * C, 2 * R, { share: 0.01 })],
      edges: edges("phones>lb lb>sockets-1 lb>sockets-2 sockets-1>rides-1 sockets-1>rides-2 sockets-2>rides-1 sockets-2>rides-2 rides-1>latest-1 rides-1>latest-2 rides-2>latest-1 rides-2>latest-2 rides-1>positions rides-2>positions rides-1>maps rides-2>maps"),
    },
  },
  {
    id: "bank-region", title: "A bank that can’t lose a payment", level: "Advanced", lesson: "disaster-recovery", real: true,
    brief: "The regulator has two rules. A payment you confirmed must already be on two machines, and customers must be served when a whole region is lost. We'll switch off each region in turn. A fraud model looks at the few requests that seem odd, and it has bad days too.",
    hint: "Waiting for a copy before confirming is a setting on the primary. But if the only copy is in the region we switch off, the primary waits for ever. Count your copies, and where they are.",
    traffic: { rps: 2_500, read: 0.8, static: 0, retries: 1 },
    goal: { maxError: 0.01, maxP99: 1_500, maxCost: 5_600, survive: ["db"], regions: true, durable: true },
    drills: [{ name: "Fraud model is down", ids: ["fraud"], set: { dead: true } }],
    start: {
      nodes: [n("client", "customers", 0, R), n("lb", "lb-a", 2 * C, 0), n("service", "bank-a", 3 * C, 0, { instances: 5 }), n("db", "ledger", 4 * C, 0), n("model", "fraud", 4 * C, R, { share: 0.015 })],
      edges: edges("customers>lb-a lb-a>bank-a bank-a>ledger bank-a>fraud"),
    },
    solution: {
      nodes: [n("client", "customers", 0, R), n("dns", "dns", C, R), n("lb", "lb-a", 2 * C, 0), n("service", "bank-a", 3 * C, 0, { instances: 5, breaker: true }), n("lb", "lb-b", 2 * C, 3 * R, { region: 1 }), n("service", "bank-b", 3 * C, 3 * R, { instances: 5, region: 1, breaker: true }),
        n("db", "ledger", 5 * C, 0, { sync: true, size: 2 }), n("replica", "copy-a", 5 * C, R, { size: 2 }), n("replica", "copy-b", 5 * C, 3 * R, { size: 2, region: 1 }), n("model", "fraud", 4 * C, R, { share: 0.015, instances: 2 })],
      edges: edges("customers>dns dns>lb-a dns>lb-b lb-a>bank-a lb-b>bank-b bank-a>ledger bank-b>ledger bank-a>copy-a bank-b>copy-a bank-a>copy-b bank-b>copy-b ledger>copy-a ledger>copy-b bank-a>fraud bank-b>fraud"),
    },
  },
  {
    id: "world-cup-feed", title: "The feed during the final", level: "Advanced", lesson: "event-driven", real: true,
    brief: "A social network on the night of the final. Traffic doubles with every goal, and each post goes to 100 followers: up to 120,000 deliveries a second. Search runs on an index that was never built for this night. Nobody should lose their feed because search is struggling.",
    hint: "Three separate jobs: reading feeds, saving posts and delivering them. A stream lets the last one happen after the reply. Feeds without search are still useful, so the app should be ready to carry on without it.",
    traffic: { rps: 30_000, read: 0.98, static: 0.6, retries: 1 }, spike: 2,
    goal: { maxError: 0.01, maxP99: 400, maxCost: 8_500, survive: ["cache", "service", "db"] },
    keep: ["fan-out", "search"],
    drills: [{ name: "Search is down", ids: ["search"], set: { dead: true } }],
    start: {
      nodes: [n("client", "fans", 0, R), n("lb", "lb", C, R), n("service", "feed", 2 * C, R, { instances: 30 }), n("db", "posts", 3 * C, 0, { size: 2 }), n("search", "search", 3 * C, R), n("worker", "fan-out", 4 * C, 2 * R, { fanout: 100 }), n("push", "phones", 5 * C, 2 * R)],
      edges: edges("fans>lb lb>feed feed>posts feed>search fan-out>phones"),
    },
    solution: {
      nodes: [n("client", "fans", 0, R), n("cdn", "cdn", C, R), n("blob", "media", 2 * C, 3 * R), n("lb", "lb", 2 * C, R),
        n("service", "feed-1", 3 * C, 0, { instances: 17, breaker: true }), n("service", "feed-2", 3 * C, 2 * R, { instances: 17, breaker: true }),
        n("cache", "feeds-1", 4 * C, -R), n("cache", "feeds-2", 4 * C, 0), n("db", "posts", 4 * C, R, { size: 2 }), n("replica", "standby", 5 * C, R, { size: 2 }), n("search", "search", 4 * C, 2 * R, { instances: 3 }),
        n("stream", "new-posts", 4 * C, 3 * R), n("worker", "fan-out", 5 * C, 3 * R, { fanout: 100, instances: 4 }), n("push", "phones", 6 * C, 3 * R, { instances: 8 })],
      edges: edges("fans>cdn cdn>media cdn>lb lb>feed-1 lb>feed-2 feed-1>feeds-1 feed-1>feeds-2 feed-2>feeds-1 feed-2>feeds-2 feed-1>posts feed-2>posts feed-1>standby feed-2>standby posts>standby feed-1>search feed-2>search feed-1>new-posts feed-2>new-posts new-posts>fan-out fan-out>phones"),
    },
  },
  {
    id: "tax-deadline", title: "Tax day and the old mainframe", level: "Advanced", lesson: "architecture-patterns", real: true,
    brief: "A government portal files every return in a mainframe from another era. It takes 500 a second and nobody dares touch it. On deadline day filing peaks at 800 a second. Late filing costs people money, so a return must be accepted even while the mainframe is off.",
    hint: "Accept the return, promise to file it, and let something else feed the mainframe at a speed it can take. One worker moves 450 a second. More workers would drown it.",
    traffic: { rps: 2_000, read: 0.9, static: 0.3, retries: 2 }, spike: 4,
    goal: { maxError: 0.01, maxP99: 200, maxCost: 2_900, survive: ["service", "db"] },
    drills: [{ name: "Mainframe is off", ids: ["mainframe"], set: { dead: true } }],
    start: {
      nodes: [n("client", "citizens", 0, R), n("lb", "lb", C, R), n("service", "portal", 2 * C, R, { instances: 8 }), n("db", "accounts", 3 * C, 0), n("external", "mainframe", 3 * C, 2 * R)],
      edges: edges("citizens>lb lb>portal portal>accounts portal>mainframe"),
    },
    solution: {
      nodes: [n("client", "citizens", 0, R), n("lb", "lb", C, R), n("service", "portal-1", 2 * C, 0, { instances: 6 }), n("service", "portal-2", 2 * C, 2 * R, { instances: 6 }), n("cache", "pages", 3 * C, -R),
        n("db", "accounts", 3 * C, 0), n("replica", "standby", 4 * C, 0), n("queue", "returns", 3 * C, 2 * R), n("worker", "filing", 4 * C, 2 * R), n("external", "mainframe", 5 * C, 2 * R)],
      edges: edges("citizens>lb lb>portal-1 lb>portal-2 portal-1>pages portal-2>pages portal-1>accounts portal-2>accounts portal-1>standby portal-2>standby accounts>standby portal-1>returns portal-2>returns returns>filing filing>mainframe filing>accounts"),
    },
  },
  {
    id: "support-agents", title: "A support desk run by agents", level: "Advanced", lesson: "ai-systems", real: true,
    brief: "Each support ticket starts an AI agent. It works in eight steps, and every step is a call to the model. When something breaks, tickets triple: 90 a second become 720 model calls. Enough GPUs for that peak would cost over $43,000 a month. You have $32,000. No ticket may be dropped, and customers watch progress on a page that must stay quick.",
    hint: "An agent's answer can take a minute, so nobody should hold a connection open for it. Put tickets in a queue. Then notice that the agents still send all their steps at once: a second queue, with one worker behind it, feeds the model at a steady 450 a second. Buy GPUs for that, not for the peak.",
    traffic: { rps: 600, read: 0.95, static: 0, retries: 1 }, spike: 3,
    goal: { maxError: 0.01, maxP99: 200, maxCost: 32_000, survive: ["service"] },
    keep: ["agents"],
    drills: [{ name: "Model is down", ids: ["model"], set: { dead: true } }, { name: "Customer records are 10 times slower", ids: ["records"], set: { slow: 10 } }],
    start: {
      nodes: [n("client", "customers", 0, R), n("lb", "lb", C, R), n("service", "desk", 2 * C, R, { instances: 3 }), n("db", "tickets", 3 * C, 0), n("worker", "agents", 4 * C, 2 * R, { fanout: 8 }), n("model", "model", 5 * C, R, { instances: 12, share: 1 }), n("external", "records", 5 * C, 3 * R, { share: 0.02 })],
      edges: edges("customers>lb lb>desk desk>tickets agents>model agents>records"),
    },
    solution: {
      nodes: [n("client", "customers", 0, R), n("lb", "lb", C, R), n("service", "desk-1", 2 * C, 0, { instances: 3 }), n("service", "desk-2", 2 * C, 2 * R, { instances: 3 }), n("db", "tickets", 3 * C, 0),
        n("queue", "inbox", 3 * C, 2 * R), n("worker", "agents", 4 * C, 2 * R, { fanout: 8 }), n("external", "records", 5 * C, 3 * R, { share: 0.02 }), n("queue", "steps", 5 * C, 2 * R), n("worker", "caller", 6 * C, 2 * R), n("model", "model", 7 * C, 2 * R, { instances: 24, share: 1 })],
      edges: edges("customers>lb lb>desk-1 lb>desk-2 desk-1>tickets desk-2>tickets desk-1>inbox desk-2>inbox inbox>agents agents>records agents>steps steps>caller caller>model"),
    },
  },
  {
    id: "research-team", title: "A team of research agents", level: "Advanced", lesson: "ai-systems", real: true,
    brief: "A question goes to a planner agent, which splits it into five parts. A researcher agent takes each part and needs four model calls to finish it. So ten questions a second become 200 model calls, plus searches of the web and of your own documents. The agents exist, but nobody has connected them. Finished reports are read by thousands.",
    hint: "Follow one question and multiply as you go: 10, then 50, then 200. Give each hand-over its own queue, so a slow researcher never blocks the planner. Reports are read far more often than they're written, so that half is an ordinary website.",
    traffic: { rps: 5_000, read: 0.998, static: 0, retries: 1 },
    goal: { maxError: 0.01, maxP99: 150, maxCost: 18_500, survive: ["service", "cache", "db"] },
    keep: ["planner", "researcher", "documents"],
    drills: [
      { name: "Web search is down", ids: ["web"], set: { dead: true } },
      { name: "A report goes viral, four times the readers", traffic: { rps: 20_000, read: 0.9995 } },
    ],
    start: {
      nodes: [n("client", "readers", 0, 0), n("lb", "lb", C, 0), n("service", "site", 2 * C, 0, { instances: 5 }), n("db", "reports", 3 * C, 0), n("worker", "planner", 3 * C, 2 * R, { fanout: 5 }), n("worker", "researcher", 5 * C, 2 * R, { fanout: 4 }), n("model", "model", 6 * C, R, { instances: 4, share: 1 }), n("vector", "documents", 6 * C, 2 * R), n("external", "web", 6 * C, 3 * R, { share: 0.5 })],
      edges: edges("readers>lb lb>site site>reports researcher>model researcher>documents researcher>web"),
    },
    solution: {
      nodes: [n("client", "readers", 0, 0), n("lb", "lb", C, 0), n("service", "site-1", 2 * C, -R, { instances: 13 }), n("service", "site-2", 2 * C, R, { instances: 13 }), n("cache", "hot-1", 3 * C, -2 * R), n("cache", "hot-2", 3 * C, -R), n("db", "reports", 3 * C, 0), n("replica", "standby", 4 * C, 0),
        n("queue", "questions", 3 * C, 2 * R), n("worker", "planner", 4 * C, 2 * R, { fanout: 5 }), n("queue", "parts", 5 * C, 2 * R), n("worker", "researcher", 6 * C, 2 * R, { fanout: 4 }), n("model", "model", 7 * C, R, { instances: 11, share: 1 }), n("vector", "documents", 7 * C, 2 * R), n("external", "web", 7 * C, 3 * R, { share: 0.5 })],
      edges: edges("readers>lb lb>site-1 lb>site-2 site-1>hot-1 site-1>hot-2 site-2>hot-1 site-2>hot-2 site-1>reports site-2>reports site-1>standby site-2>standby reports>standby site-1>questions site-2>questions questions>planner planner>parts parts>researcher researcher>model researcher>documents researcher>web researcher>reports"),
    },
  },
];
