export const TRACKS = [
  { title: "Foundations", about: "How to reason about load, delay and failure before you draw a single box.",
    lessons: ["thinking-in-systems", "request-journey", "latency-and-throughput", "estimation", "scaling", "availability"] },
  { title: "Handling traffic", about: "Everything between your users and your code.",
    lessons: ["load-balancing", "caching", "cdn", "api-design", "realtime", "rate-limiting"] },
  { title: "Storing data", about: "Where it lives, how you find it, and what to do when it no longer fits.",
    lessons: ["choosing-a-database", "indexing", "transactions", "replication", "sharding", "consistent-hashing"] },
  { title: "Agreeing across machines", about: "What changes when no single computer knows the truth.",
    lessons: ["consistency", "quorums", "consensus", "time-and-order", "distributed-transactions", "idempotency"] },
  { title: "Working in the background", about: "Queues, streams and splitting a system into parts.",
    lessons: ["queues", "event-streams", "microservices"] },
  { title: "Running it for real", about: "Keeping it up, knowing when it isn't, and changing it safely.",
    lessons: ["resilience", "observability", "deployments", "security", "multi-region", "putting-it-together"] },
] as const;
export const LESSON_ORDER: string[] = TRACKS.flatMap((t) => [...t.lessons]);
export const CASE_ORDER = ["url-shortener", "rate-limiter", "news-feed", "chat", "video", "typeahead", "ticketing", "payments", "ride-hailing", "file-sync"];
