/** Each step is a link into the site. The page fills in titles and ticks off what's already done. */
export interface Stage { when: string; goal: string; steps: string[] }
export interface Path { slug: string; title: string; who: string; result: string; time: string; stages: Stage[] }

const L = (...s: string[]) => s.map((x) => `/learn/${x}`);
const lab = (...s: string[]) => s.map((x) => `/labs/${x}`);
const cs = (...s: string[]) => s.map((x) => `/cases/${x}`);
const ch = (...s: string[]) => s.map((x) => `/playground?challenge=${x}`);
const iv = (...s: string[]) => s.map((x) => `/interview/${x}`);

export const PATHS: Path[] = [
  {
    slug: "new", title: "I’m new to this", who: "You can write some code, and system diagrams still look like alphabet soup.",
    result: "You can design a small product that stays up, and say why each part is there.", time: "Four weeks",
    stages: [
      { when: "Week 1", goal: "What happens when someone opens your site", steps: [...L("thinking-in-systems", "request-journey", "inside-a-server", "networking", "dns"), ...cs("blog")] },
      { when: "Week 2", goal: "Handling more people than one server can", steps: [...L("latency-and-throughput", "scaling", "load-balancing", "caching"), ...lab("queueing", "load-balancing"), ...ch("first-thousand")] },
      { when: "Week 3", goal: "Keeping data safe and easy to find", steps: [...L("choosing-a-database", "data-modeling", "indexing", "transactions"), ...cs("todo-app", "small-shop")] },
      { when: "Week 4", goal: "Putting a whole design together", steps: [...L("api-design", "availability", "security", "estimation"), ...cs("url-shortener"), ...iv("url-shortener")] },
    ],
  },
  {
    slug: "interview", title: "I have an interview in two weeks", who: "You know how to build software and need to show it at a whiteboard.",
    result: "You have a method, the classic designs, and at least four scored practice runs.", time: "Two weeks",
    stages: [
      { when: "Days 1 and 2", goal: "The method, and a first score to beat", steps: [...L("putting-it-together", "estimation"), ...iv("url-shortener")] },
      { when: "Days 3 to 5", goal: "The parts that appear in every answer", steps: [...L("load-balancing", "caching", "choosing-a-database", "indexing", "queues", "rate-limiting"), ...lab("cache-stampede", "rate-limiting")] },
      { when: "Days 6 to 8", goal: "Data that has outgrown one machine", steps: [...L("replication", "sharding", "consistent-hashing", "consistency"), ...lab("shard-keys", "quorum"), ...iv("typeahead")] },
      { when: "Days 9 to 11", goal: "The questions that get asked most", steps: [...cs("rate-limiter", "web-crawler", "notifications"), ...L("idempotency", "realtime"), ...iv("news-feed", "chat")] },
      { when: "Days 12 to 14", goal: "Harder questions, against the clock", steps: [...L("resilience", "design-documents"), ...iv("ticketing", "ride-hailing"), "/cheatsheet"] },
    ],
  },
  {
    slug: "weekend", title: "My interview is in two days", who: "There’s no time for theory. You need the parts that score.",
    result: "You can follow a method, size a system, and answer the usual follow-up questions.", time: "Two days",
    stages: [
      { when: "Day 1", goal: "The method and the main parts", steps: [...L("putting-it-together", "estimation", "caching", "choosing-a-database", "sharding", "queues"), ...iv("url-shortener")] },
      { when: "Day 2", goal: "Practise, then fix what was weak", steps: [...L("consistency", "idempotency"), ...iv("news-feed", "ticketing"), "/cheatsheet"] },
    ],
  },
  {
    slug: "senior", title: "I build things and want to go deeper", who: "You ship features. Now you’re asked why the system fell over.",
    result: "You can find the limit of a system, survive its failures, and change it while it runs.", time: "Six weeks",
    stages: [
      { when: "Weeks 1 and 2", goal: "Why systems fail under load", steps: [...L("concurrency", "distributed-caching", "resilience", "observability"), ...lab("tail-latency", "retry-backoff", "circuit-breaker"), ...ch("retry-storm", "supplier-down")] },
      { when: "Week 3", goal: "What databases really do", steps: [...L("storage-engines", "transactions", "replication"), ...lab("lsm-tree", "isolation")] },
      { when: "Weeks 4 and 5", goal: "Agreement between machines", steps: [...L("consistency", "quorums", "consensus", "time-and-order", "distributed-transactions", "idempotency"), ...lab("raft", "commit-or-undo"), ...cs("key-value-store")] },
      { when: "Week 6", goal: "Running it, and changing it safely", steps: [...L("delivery-pipelines", "deployments", "incidents", "multi-region", "migrations", "design-documents"), ...ch("lose-a-region", "bank-region", "tax-deadline"), ...iv("payments")] },
    ],
  },
  {
    slug: "ai", title: "I’m building with AI", who: "The demo works. Now it has to be fast, affordable and safe for real users.",
    result: "You can serve models at scale, ground them in your own data, and know when they’re wrong.", time: "Two weeks",
    stages: [
      { when: "Days 1 to 5", goal: "The system around the model", steps: [...L("ai-systems", "search", "caching", "rate-limiting"), ...lab("vector-search", "text-search"), "/playground?preset=ai-assistant"] },
      { when: "Days 6 to 10", goal: "Making it fast and affordable", steps: [...L("model-serving", "queues", "resilience", "cost"), ...lab("queueing"), ...ch("gpu-bill", "support-agents", "research-team")] },
      { when: "Days 11 to 14", goal: "Data you can trust, and people’s privacy", steps: [...L("ml-systems", "ranking-and-ads", "data-governance", "data-protection", "observability")] },
    ],
  },
  {
    slug: "agents", title: "I’m building an AI agent", who: "You have a model that calls tools. Now people will depend on what it does.",
    result: "You can design agents that finish the job, stay within budget, and can’t do much harm when they’re fooled.", time: "Two weeks",
    stages: [
      { when: "Days 1 to 3", goal: "The loop, and giving it powers", steps: [...L("agents", "agent-tools"), "/playground?preset=agent-loop", ...ch("agent-demo")] },
      { when: "Days 4 to 7", goal: "Right answers on long tasks", steps: [...lab("agent-accuracy", "agent-context"), ...L("agent-reliability", "agent-context", "idempotency"), ...ch("agent-outage", "agent-tokens")] },
      { when: "Days 8 to 11", goal: "Teams of agents, and keeping them safe", steps: [...L("agent-orchestration", "queues", "agent-safety"), ...ch("agent-spinner", "agent-refunds"), ...cs("research-agent", "coding-agent")] },
      { when: "Days 12 to 14", goal: "Running it, and proving you can", steps: [...L("agent-operations", "observability"), ...cs("support-agent"), ...ch("agent-company"), ...iv("support-agent")] },
    ],
  },
];
export const getPath = (slug: string) => PATHS.find((p) => p.slug === slug);
