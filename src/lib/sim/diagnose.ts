import { KINDS } from "./kinds";
import { compact, ms, pct } from "@/lib/format";
import type { Graph, SimState, Traffic } from "./types";

export interface Finding {
  level: "fail" | "warn" | "good";
  title: string;
  detail: string;
  /** Lesson slug that explains the fix. */
  lesson?: string;
  node?: string;
}

/** Turns simulator state into plain-language advice, most urgent first. */
export function diagnose(g: Graph, traffic: Traffic, s: SimState): Finding[] {
  const out: Finding[] = [];
  const kinds = new Set(g.nodes.map((n) => n.kind));
  const targets = (id: string) => g.edges.filter((e) => e.from === id).map((e) => g.nodes.find((n) => n.id === e.to)!).filter(Boolean);
  const sources = (id: string) => g.edges.filter((e) => e.to === id).length;
  const name = (id: string) => g.nodes.find((n) => n.id === id)?.label ?? id;

  const client = g.nodes.find((n) => n.kind === "client");
  if (!client || !targets(client.id).length)
    return [{ level: "fail", title: "Nothing is connected to your users", detail: "Drag from the dot on the right edge of Users to another component.", node: client?.id }];

  for (const n of g.nodes) {
    const st = s.nodes[n.id];
    if (!st || n.dead || n.kind === "client") continue;
    const failing = st.ok < 0.99;
    const hot = st.util > 0.8;

    if (n.kind === "queue") {
      if (!targets(n.id).some((t) => !t.dead)) out.push({ level: "fail", title: `Nothing is reading from ${name(n.id)}`, detail: "Connect a worker, or messages pile up forever.", lesson: "queues", node: n.id });
      else if (st.queue > 500) out.push({ level: "warn", title: `${name(n.id)} has ${compact(st.queue)} messages waiting`, detail: "Fine during a burst. If it keeps growing, workers are slower than arrivals on average, so add workers.", lesson: "queues", node: n.id });
      continue;
    }
    if (!failing && !hot) continue;
    const load = `${name(n.id)} is at ${pct(st.util)} of capacity`;
    const title = failing ? `${load} and dropping ${compact(st.dropped)} requests a second` : load;
    const level = failing ? "fail" : "warn";

    if (n.kind === "db") {
      const feeds = g.edges.filter((e) => e.to === n.id && KINDS[g.nodes.find((x) => x.id === e.from)!.kind].to.includes("cache"));
      const cached = feeds.some((e) => targets(e.from).some((t) => t.kind === "cache" && !t.dead));
      const deadCache = feeds.some((e) => targets(e.from).some((t) => t.kind === "cache" && t.dead));
      const readHeavy = traffic.read * (1 - traffic.static) > (1 - traffic.read) * 2;
      if (deadCache) out.push({ level, title, detail: "The cache in front of it is down, so every read lands here. Bring it back, or run two so that losing one is survivable.", lesson: "caching", node: n.id });
      else if (readHeavy && !cached) out.push({ level, title, detail: "Most of this work is reads. Connect the app servers to a cache, or add a read replica.", lesson: "caching", node: n.id });
      else if (readHeavy) out.push({ level, title, detail: "Reads that miss the cache still add up. Raise the hit ratio or add a read replica.", lesson: "replication", node: n.id });
      else out.push({ level, title, detail: "Writes are the problem, so caches and replicas won't help. Use a bigger size, buffer bursts with a queue, or connect a second database to shard.", lesson: "sharding", node: n.id });
    } else if (n.kind === "service") {
      out.push({ level, title, detail: n.autoscale ? "Autoscaling is catching up. It takes about three seconds to add servers." : "App servers are stateless, so add instances or turn on autoscaling.", lesson: "scaling", node: n.id });
    } else if (n.kind === "worker") {
      if (st.util > 1.01) out.push({ level, title, detail: "Add workers to drain the queue faster.", lesson: "queues", node: n.id });
    } else {
      out.push({ level, title, detail: "Add instances to spread the load.", lesson: "scaling", node: n.id });
    }
  }

  for (const n of g.nodes.filter((x) => x.dead))
    out.push({ level: s.metrics.errorRate > 0.01 ? "fail" : "warn", title: `${name(n.id)} is down`, detail: s.metrics.errorRate > 0.01 ? "Requests that need it are failing. Nothing else in the design can take over its job." : "The rest of the system is covering for it. That's what redundancy buys you.", lesson: "availability", node: n.id });

  if (traffic.retries > 0 && s.metrics.errorRate > 0.05)
    out.push({ level: "fail", title: `Retries have raised traffic to ${compact(s.metrics.offered)} a second`, detail: "Each failure creates another request. Shed load at a gateway so that the requests you accept can succeed.", lesson: "resilience" });
  if (s.metrics.throttled > 0.01)
    out.push({ level: "warn", title: `The gateway is rejecting ${pct(s.metrics.throttled)} of requests`, detail: "Those users get a quick 429 instead of a timeout. Raise the limit if the back end has room.", lesson: "rate-limiting" });
  if (traffic.static > 0.5 && !kinds.has("cdn") && traffic.rps > 2_000)
    out.push({ level: "warn", title: "Your own servers are sending static files", detail: `${pct(traffic.static)} of reads are files that never change. A CDN would serve them close to users.`, lesson: "cdn" });
  if (!out.length) {
    const spof = g.nodes.find((n) => n.kind === "service" && sources(n.id) > 0 && g.nodes.filter((x) => x.kind === "service").length === 1);
    out.push({ level: "good", title: `Healthy at ${compact(traffic.rps)} requests a second`, detail: `The slowest 1% take ${ms(s.metrics.p99)}. ${spof ? `Try taking ${name(spof.id)} down to see what depends on it.` : "Raise the traffic to find the next bottleneck."}`, lesson: spof ? "availability" : undefined });
  }
  const rank = { fail: 0, warn: 1, good: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level]);
}
