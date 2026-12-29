export const TRACKS = [
  { title: "Foundations", level: "Beginner", about: "How to reason about load, delay and failure before you draw a single box.",
    lessons: ["thinking-in-systems", "request-journey", "inside-a-server", "latency-and-throughput", "estimation", "scaling", "availability"] },
  { title: "Networks and APIs", level: "Beginner", about: "How machines find each other, talk, and agree on what the words mean.",
    lessons: ["networking", "dns", "api-design", "api-styles", "realtime", "proxies", "cloud-networking"] },
  { title: "Handling traffic", level: "Beginner", about: "Everything between your users and your code.",
    lessons: ["load-balancing", "caching", "distributed-caching", "cdn", "rate-limiting"] },
  { title: "Storing data", level: "Intermediate", about: "Where it lives, how you find it, and what to do when it no longer fits.",
    lessons: ["choosing-a-database", "data-modeling", "indexing", "transactions", "nosql", "object-storage", "replication", "sharding", "consistent-hashing"] },
  { title: "Data with special needs", level: "Intermediate", about: "Text, maps, money, reports and huge counts, plus what a database does inside.",
    lessons: ["storage-engines", "search", "geospatial", "probabilistic", "analytics", "data-governance", "money-and-stock"] },
  { title: "Background work", level: "Intermediate", about: "Queues, streams and jobs: the work that can wait, done reliably.",
    lessons: ["queues", "event-streams", "event-driven", "batch-and-stream", "job-scheduling"] },
  { title: "Shaping the software", level: "Intermediate", about: "Where to draw the lines inside a system, and what to run it on.",
    lessons: ["design-documents", "object-design", "concurrency", "microservices", "architecture-patterns", "containers", "serverless", "multi-tenancy"] },
  { title: "Apps, media and devices", level: "Intermediate", about: "Everything on the user's side: browsers, phones, video, messages and machines that go quiet.",
    lessons: ["frontend", "offline-and-mobile", "media", "reaching-people", "connected-devices"] },
  { title: "Agreeing across machines", level: "Advanced", about: "What changes when no single computer knows the truth.",
    lessons: ["consistency", "quorums", "consensus", "time-and-order", "membership", "distributed-locks", "conflict-resolution", "distributed-transactions", "idempotency"] },
  { title: "Security and privacy", level: "Intermediate", about: "Who gets in, what they may do, and what happens when someone breaks the rules.",
    lessons: ["security", "identity", "data-protection", "abuse"] },
  { title: "Running it for real", level: "Advanced", about: "Keeping it up, knowing when it isn't, and changing it safely.",
    lessons: ["resilience", "observability", "delivery-pipelines", "deployments", "testing", "performance", "incidents", "disaster-recovery", "multi-region", "migrations", "cost"] },
  { title: "AI systems", level: "Advanced", about: "Systems built around models: training them, ranking with them, and serving them.",
    lessons: ["ml-systems", "ranking-and-ads", "ai-systems", "model-serving"] },
  { title: "Agentic AI", level: "Advanced", about: "Models that take steps, use tools and change things. How to make them right, safe and worth the money.",
    lessons: ["agents", "agent-tools", "agent-context", "agent-reliability", "agent-orchestration", "agent-safety", "agent-operations"] },
  { title: "The big picture", level: "Advanced", about: "A method that pulls the whole course together.",
    lessons: ["putting-it-together"] },
] as const;
export const LESSON_ORDER: string[] = TRACKS.flatMap((t) => [...t.lessons]);
/** Easiest first. Each case's own front matter says which level it belongs to. */
export const CASE_ORDER = [
  "blog", "todo-app", "url-shortener", "pastebin", "weather-app", "photo-gallery", "small-shop", "poll",
  "rate-limiter", "leaderboard", "typeahead", "notifications", "news-feed", "chat", "video", "web-crawler",
  "nearby-places", "hotel-booking", "online-judge",
  "file-sync", "ticketing", "payments", "ride-hailing", "food-delivery", "email-service", "maps", "web-search", "ad-clicks", "ai-chat", "support-agent", "research-agent", "coding-agent", "collaborative-editor", "metrics-platform", "key-value-store", "stock-exchange",
];
export const LEVELS = [
  { name: "Beginner", about: "Everyday products on one or two servers. New words are explained as they come up." },
  { name: "Intermediate", about: "Millions of users, one hard idea at a time: caches, queues, rankings, live connections." },
  { name: "Advanced", about: "Money, ordering, conflicts and scale, where the easy answers stop working." },
] as const;
export type Level = (typeof LEVELS)[number]["name"];
