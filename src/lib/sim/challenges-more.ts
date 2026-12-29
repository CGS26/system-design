import { makeNode as n } from "./kinds";
import type { Challenge } from "./challenges";

const C = 200, R = 110;
const edges = (s: string) => s.trim().split(/\s+/).map((p) => ({ from: p.split(">")[0], to: p.split(">")[1] }));
const users = (y = R) => n("client", "users", 0, y);

export const MORE: Challenge[] = [
  {
    id: "mixed-fleet", title: "The lopsided fleet", level: "Beginner", lesson: "load-balancing",
    brief: "Half your servers were moved to bigger groups, but the balancer still sends the same amount to each group. The small one is drowning while the big one is nearly idle. There's no money for more servers.",
    hint: "You have enough capacity already. Look at the load balancer's own settings.",
    traffic: { rps: 7_000, read: 0.95, static: 0.2, retries: 0 },
    goal: { maxError: 0.01, maxP99: 120, maxCost: 1_250 },
    start: { nodes: [users(), n("lb", "lb", C, R), n("service", "small", 2 * C, 0, { instances: 2 }), n("service", "big", 2 * C, 2 * R, { instances: 8 }), n("cache", "cache", 3 * C, 0), n("db", "db", 3 * C, 2 * R)], edges: edges("users>lb lb>small lb>big small>cache small>db big>cache big>db") },
    solution: { nodes: [users(), n("lb", "lb", C, R, { weighted: true }), n("service", "small", 2 * C, 0, { instances: 2 }), n("service", "big", 2 * C, 2 * R, { instances: 8 }), n("cache", "cache", 3 * C, 0), n("db", "db", 3 * C, 2 * R)], edges: edges("users>lb lb>small lb>big small>cache small>db big>cache big>db") },
  },
  {
    id: "night-shift", title: "The night shift", level: "Beginner", lesson: "job-scheduling",
    brief: "A scheduled report writes 6,000 rows a second straight into the live database. For those few seconds, customers see errors. The report can take longer. Customers can't wait.",
    hint: "The job doesn't need to run at full speed. Put something between it and the database that sets the pace.",
    traffic: { rps: 2_000, read: 0.9, static: 0, retries: 0 },
    goal: { maxError: 0.01, maxP99: 150, maxCost: 1_600 },
    start: { nodes: [users(0), n("lb", "lb", C, 0), n("service", "app", 2 * C, 0, { instances: 4 }), n("db", "db", 4 * C, 0), n("scheduler", "report", 0, 2 * R, { rate: 6_000 }), n("worker", "batch", 2 * C, 2 * R, { instances: 14 })], edges: edges("users>lb lb>app app>db report>batch batch>db") },
    solution: { nodes: [users(0), n("lb", "lb", C, 0), n("service", "app", 2 * C, 0, { instances: 4 }), n("db", "db", 4 * C, 0, { size: 2 }), n("scheduler", "report", 0, 2 * R, { rate: 6_000 }), n("queue", "jobs", C, 2 * R), n("worker", "batch", 2 * C, 2 * R, { instances: 4 })], edges: edges("users>lb lb>app app>db report>jobs jobs>batch batch>db") },
  },
  {
    id: "supplier-down", title: "Someone else's bad day", level: "Intermediate", lesson: "resilience",
    brief: "Checkout calls a payment provider that is having a terrible day: twenty times slower than usual. You can't fix it or replace it. Keep the shop selling.",
    hint: "A payment that is confirmed a minute later is still a payment. Or teach the app to stop calling something that keeps failing.",
    traffic: { rps: 2_000, read: 0.9, static: 0, retries: 0 },
    goal: { maxError: 0.01, maxP99: 200, maxCost: 1_400 },
    start: { nodes: [users(), n("lb", "lb", C, R), n("service", "shop", 2 * C, R, { instances: 4 }), n("db", "db", 3 * C, 0), n("external", "payments", 3 * C, 2 * R, { slow: 20 })], edges: edges("users>lb lb>shop shop>db shop>payments") },
    solution: { nodes: [users(), n("lb", "lb", C, R), n("service", "shop", 2 * C, R, { instances: 4, breaker: true }), n("db", "db", 3 * C, 0), n("external", "payments", 3 * C, 2 * R, { slow: 20 })], edges: edges("users>lb lb>shop shop>db shop>payments") },
  },
  {
    id: "junk-flood", title: "The unwelcome crowd", level: "Intermediate", lesson: "abuse",
    brief: "40,000 junk requests a second are hiding 3,000 real ones. A rate limit alone can't tell them apart, so it turns away your customers too.",
    hint: "The junk has to be recognised and dropped before anything limits or serves it.",
    traffic: { rps: 3_000, read: 0.9, static: 0, retries: 1, attack: 40_000 },
    goal: { maxError: 0.01, maxP99: 150, maxCost: 1_300, maxThrottled: 0.01 },
    start: { nodes: [users(), n("gateway", "gateway", C, R, { limit: 4_000, instances: 3 }), n("service", "app", 2 * C, R, { instances: 7 }), n("db", "db", 3 * C, R)], edges: edges("users>gateway gateway>app app>db") },
    solution: { nodes: [users(), n("waf", "firewall", C, R), n("gateway", "gateway", 2 * C, R, { limit: 6_000 }), n("service", "app", 3 * C, R, { instances: 6 }), n("cache", "cache", 4 * C, 0), n("db", "db", 4 * C, R)], edges: edges("users>firewall firewall>gateway gateway>app app>cache app>db") },
  },
  {
    id: "count-everything", title: "Count everything", level: "Intermediate", lesson: "caching",
    brief: "Every view of every video adds one to a counter: 13,500 writes a second to the same rows. Losing a few seconds of counts in a crash is fine. Losing the budget isn't.",
    hint: "A hundred additions to one counter can be saved as a single write. What could hold them for a moment?",
    traffic: { rps: 15_000, read: 0.1, static: 0, retries: 0 },
    goal: { maxError: 0.01, maxP99: 100, maxCost: 2_600 },
    start: { nodes: [users(), n("lb", "lb", C, R), n("service", "counter", 2 * C, R, { instances: 18 }), n("cache", "cache", 3 * C, 0), n("db", "db", 3 * C, 2 * R, { size: 2 })], edges: edges("users>lb lb>counter counter>cache counter>db") },
    solution: { nodes: [users(), n("lb", "lb", C, R), n("service", "counter", 2 * C, R, { instances: 18 }), n("cache", "cache", 3 * C, 0, { mode: "behind" }), n("db", "db", 3 * C, 2 * R, { size: 2 })], edges: edges("users>lb lb>counter counter>cache counter>db") },
  },
  {
    id: "speed-of-light", title: "The speed of light", level: "Intermediate", lesson: "multi-region",
    brief: "Half your readers live on another continent and every page makes the long trip twice. Get the slowest 1% under 130 ms for everyone. The few writes can still travel.",
    hint: "Give the far readers their own servers and a copy of the data, both in region B. A server prefers a replica in its own region.",
    traffic: { rps: 4_000, read: 0.995, static: 0, retries: 0 },
    goal: { maxError: 0.01, maxP99: 130, maxCost: 2_200 },
    start: { nodes: [n("client", "near", 0, 0), n("client", "far", 0, 2 * R, { region: 1 }), n("lb", "lb", C, R), n("service", "app", 2 * C, R, { instances: 6 }), n("db", "db", 3 * C, R, { size: 2 })], edges: edges("near>lb far>lb lb>app app>db") },
    solution: { nodes: [n("client", "near", 0, 0), n("client", "far", 0, 2 * R, { region: 1 }), n("lb", "lb", C, 0), n("service", "app", 2 * C, 0, { instances: 4 }), n("db", "db", 3 * C, 0, { size: 2 }), n("lb", "lb-b", C, 2 * R, { region: 1 }), n("service", "app-b", 2 * C, 2 * R, { region: 1, instances: 4 }), n("replica", "replica-b", 3 * C, 2 * R, { region: 1 })], edges: edges("near>lb far>lb-b lb>app app>db lb-b>app-b app-b>db app-b>replica-b db>replica-b") },
  },
  {
    id: "gpu-bill", title: "The GPU bill", level: "Advanced", lesson: "ai-systems",
    brief: "One request in ten asks an AI model, and each GPU answers 20 a second. The obvious fix is ten more GPUs at $1,200 each. You have room for two.",
    hint: "People ask the same questions. A cached answer never reaches the model.",
    traffic: { rps: 2_000, read: 0.98, static: 0, retries: 0 },
    goal: { maxError: 0.01, maxP99: 1_600, maxCost: 3_500 },
    start: { nodes: [users(), n("lb", "lb", C, R), n("service", "app", 2 * C, R, { instances: 4 }), n("model", "model", 3 * C, 0, { share: 0.1 }), n("db", "db", 3 * C, 2 * R)], edges: edges("users>lb lb>app app>model app>db") },
    solution: { nodes: [users(), n("lb", "lb", C, R), n("service", "app", 2 * C, R, { instances: 4 }), n("cache", "answers", 3 * C, R), n("model", "model", 3 * C, 0, { share: 0.1, instances: 2 }), n("db", "db", 3 * C, 2 * R)], edges: edges("users>lb lb>app app>answers app>model app>db") },
  },
  {
    id: "celebrity-post", title: "The celebrity problem", level: "Advanced", lesson: "event-driven",
    brief: "Each post has to reach 200 followers' phones: 200 posts a second become 40,000 deliveries. The worker that fans them out exists but nothing feeds it. Hook it up without making authors wait or losing a single delivery.",
    hint: "Saving a post and delivering it are different jobs. Publish it to a stream and let the worker read from there. A queue would replace the database write, so it needs more care. Senders need room for 40,000 a second.",
    traffic: { rps: 2_000, read: 0.9, static: 0, retries: 0 },
    goal: { maxError: 0.01, maxP99: 150, maxCost: 1_800 },
    start: { nodes: [users(), n("lb", "lb", C, R), n("service", "app", 2 * C, R, { instances: 3 }), n("worker", "fan-out", 4 * C, 2 * R, { fanout: 200 }), n("push", "sender", 5 * C, 2 * R), n("db", "db", 3 * C, 0)], edges: edges("users>lb lb>app app>db fan-out>sender") },
    solution: { nodes: [users(), n("lb", "lb", C, R), n("service", "app", 2 * C, R, { instances: 4 }), n("stream", "posts", 3 * C, 2 * R), n("worker", "fan-out", 4 * C, 2 * R, { fanout: 200 }), n("push", "sender", 5 * C, 2 * R, { instances: 3 }), n("db", "db", 3 * C, 0)], edges: edges("users>lb lb>app app>db app>posts posts>fan-out fan-out>sender") },
  },
  {
    id: "lose-a-region", title: "Lose a region", level: "Advanced", lesson: "disaster-recovery",
    brief: "We will switch off a whole region, then the other one. Users must be served from whichever is left, once their DNS answers expire.",
    hint: "Each region needs its own balancer, enough servers for everyone, and a copy of the data. DNS decides where people go. A replica takes over when the primary's region is gone.",
    traffic: { rps: 3_000, read: 0.9, static: 0, retries: 0 },
    goal: { maxError: 0.01, maxP99: 400, maxCost: 2_400, regions: true },
    start: { nodes: [users(), n("lb", "lb-a", 2 * C, 0), n("service", "app-a", 3 * C, 0, { instances: 5 }), n("db", "primary", 4 * C, 0)], edges: edges("users>lb-a lb-a>app-a app-a>primary") },
    solution: { nodes: [users(), n("dns", "dns", C, R), n("lb", "lb-a", 2 * C, 0), n("service", "app-a", 3 * C, 0, { instances: 5 }), n("db", "primary", 4 * C, 0), n("lb", "lb-b", 2 * C, 2 * R, { region: 1 }), n("service", "app-b", 3 * C, 2 * R, { instances: 5, region: 1 }), n("replica", "standby", 4 * C, 2 * R, { region: 1 })], edges: edges("users>dns dns>lb-a dns>lb-b lb-a>app-a lb-b>app-b app-a>primary app-b>primary app-a>standby app-b>standby primary>standby") },
  },
];
