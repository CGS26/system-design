import { delayOf, rulesOf, worldOf } from "./world";
import { KINDS, shareOf, stepsOf } from "./kinds";
import { RISKY, TOOL_SHARE } from "./agents";
import { compact, few, ms, pct, span } from "@/lib/format";
import type { Graph, Kind, SimNode, SimState, Traffic } from "./types";

export interface Finding {
  level: "fail" | "warn" | "good";
  title: string;
  detail: string;
  /** Lesson slug that explains the fix. */
  lesson?: string;
  node?: string;
  /** A change that settles it: new settings for that part, or a new part. */
  fix?: { label: string; set?: Partial<SimNode>; add?: Kind };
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

  out.push(...agentAdvice(g, s));

  for (const n of g.nodes) {
    const st = s.nodes[n.id];
    if (!st || n.dead || n.kind === "client") continue;
    const failing = st.ok < 0.99;
    const hot = st.util > 0.8;

    if (n.kind === "scheduler") {
      if (!targets(n.id).length) out.push({ level: "warn", title: `${name(n.id)} has nothing to run`, detail: "Connect it to a queue, so its batches can be worked through steadily.", lesson: "job-scheduling", node: n.id });
      continue;
    }
    if (n.kind === "stream") {
      const [slowest, lag] = Object.entries(st.lag).sort((a, b) => b[1] - a[1])[0] ?? [];
      if (!targets(n.id).some((t) => !t.dead)) out.push({ level: "warn", title: `Nobody is reading ${name(n.id)}`, detail: "Events are kept, but nothing acts on them. Connect a worker or a warehouse.", lesson: "event-streams", node: n.id });
      else if (slowest && lag! > 500) out.push({ level: "warn", title: `${name(slowest)} is ${compact(lag!)} events behind`, detail: "Other consumers aren't affected. If the gap keeps growing, add instances to this one.", lesson: "event-streams", node: slowest });
      if (st.ok >= 0.99) continue;
    }
    const tripped = Object.keys(st.open).filter((d) => st.open[d] > 0);
    if (tripped.length) out.push({ level: "warn", title: `${name(n.id)} has stopped calling ${tripped.map(name).join(" and ")}`, detail: "The circuit breaker is open, so users get an answer with something missing instead of an error. It tests the connection every few seconds.", lesson: "resilience", node: tripped[0] });
    if (n.kind === "fn" && st.cold > 0.5) out.push({ level: "warn", title: `${name(n.id)} is starting cold copies`, detail: "Traffic rose faster than running copies could absorb, so some users wait for a start. Keeping a few warm avoids it.", lesson: "serverless", node: n.id });
    if ((n.slow ?? 1) > 1) out.push({ level: failing ? "fail" : "warn", title: `${name(n.id)} is running ${n.slow} times slower than normal`, detail: "A slow part is worse than a dead one, because callers keep waiting for it. Take it out, or stop depending on it.", lesson: "resilience", node: n.id });
    if (n.kind === "queue") {
      if (!targets(n.id).some((t) => !t.dead)) out.push({ level: "fail", title: `Nothing is reading from ${name(n.id)}`, detail: "Connect a worker, or messages pile up forever.", lesson: "queues", node: n.id });
      else if (st.queue > 500) out.push({ level: "warn", title: `${name(n.id)} has ${compact(st.queue)} messages waiting`, detail: "Fine during a burst. If it keeps growing, workers are slower than arrivals on average, so add workers.", lesson: "queues", node: n.id });
      continue;
    }
    if (!failing && !hot) continue;
    const load = `${name(n.id)} is at ${pct(st.util)} of capacity`;
    const title = failing ? `${load} and dropping ${n.kind === "agent" ? `${few(st.dropped)} tasks` : `${few(st.dropped)} requests`} a second` : load;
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
      out.push({ level, title, detail: n.autoscale ? `Autoscaling is catching up. It waits ${rulesOf(g).scaleAfter} seconds before adding servers.` : "App servers are stateless, so add instances or turn on autoscaling.", lesson: "scaling", node: n.id });
    } else if (n.kind === "fn") {
      out.push({ level, title, detail: "It has hit its limit on simultaneous copies. Raise the limit, or move steady traffic to app servers, which cost far less when busy.", lesson: "serverless", node: n.id });
    } else if (n.kind === "nosql") {
      out.push({ level, title, detail: n.quorum ? "Add nodes, or let reads ask one copy. Majority reads cost twice as much." : "Add nodes. Each one brings its own share of reads and writes.", lesson: "nosql", node: n.id });
    } else if (n.kind === "model" && g.edges.some((e) => e.to === n.id && ["agent", "router"].includes(g.nodes.find((x) => x.id === e.from)!.kind))) {
      out.push({ level, title, detail: "Agents call it on every step. Shorten their prompts with a memory, send easy steps to a small model, or add GPUs.", lesson: "agent-operations", node: n.id });
    } else if (n.kind === "model") {
      out.push({ level, title, detail: "GPUs are slow and expensive to add. Cache repeated answers first, or send fewer requests to the model.", lesson: "ai-systems", node: n.id });
    } else if (n.kind === "human") {
      out.push({ level, title: `${name(n.id)} can't keep up`, detail: `${n.instances} ${n.instances === 1 ? "person decides" : "people decide"} about ${compact(n.instances * (n.cap ?? KINDS.human.capacity) * 3600)} an hour, and ${compact(st.in * 3600)} arrive. Send them fewer tasks, only the risky ones, or add people.`, lesson: "agent-safety", node: n.id });
    } else if (n.kind === "agent") {
      out.push({ level, title, detail: "Agents mostly wait, so copies are cheap. Add some, and check that the model behind them has room.", lesson: "agents", node: n.id });
    } else if (n.kind === "external") {
      out.push({ level, title, detail: "You can't scale someone else's service. Call it from a worker behind a queue, or turn on the caller's circuit breaker.", lesson: "resilience", node: n.id });
    } else if (n.kind === "coord") {
      out.push({ level, title, detail: "Agreement doesn't scale by adding members. Lock less often, or lock only what needs it.", lesson: "distributed-locks", node: n.id });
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
  if ((traffic.attack ?? 0) > 0 && !kinds.has("waf"))
    out.push({ level: traffic.attack! > traffic.rps * 0.2 ? "fail" : "warn", title: `${compact(traffic.attack!)} junk requests a second are getting in`, detail: "They use the same servers as your customers. A firewall drops them first.", lesson: "abuse" });
  if (s.metrics.degraded > 0.01)
    out.push({ level: "warn", title: `${pct(s.metrics.degraded)} of answers are missing something`, detail: "A dependency isn't answering and the app is carrying on without it. That's the plan working, but it still needs fixing.", lesson: "resilience" });
  const site = (n: Graph["nodes"][number]) => n.region ?? 0;
  const inOf = (id: string) => site(g.nodes.find((n) => n.id === id)!);
  const far = g.edges.find((e) => { const a = g.nodes.find((n) => n.id === e.from)!, b = g.nodes.find((n) => n.id === e.to)!; return ["service", "fn"].includes(a.kind) && ["cache", "auth", "nosql"].includes(b.kind) && site(a) !== site(b) && (s.flow[`${e.from}>${e.to}`] ?? 0) > 1; });
  if (far) out.push({ level: "warn", title: `${name(far.from)} calls ${name(far.to)} in another region`, detail: `Each trip adds about ${delayOf(worldOf(g), inOf(far.from), inOf(far.to))} ms. Put a copy of what it needs in its own region.`, lesson: "multi-region", node: far.to });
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

/** Problems that never show up as errors: wrong answers, harmful actions, loops and lost progress. */
function agentAdvice(g: Graph, s: SimState): Finding[] {
  const out: Finding[] = [], name = (n: SimNode) => n.label ?? n.id;
  const add = (level: Finding["level"], n: SimNode, title: string, detail: string, lesson: string, fix?: Finding["fix"]) => out.push({ level, node: n.id, title, detail, lesson, fix });
  for (const n of g.nodes) {
    const st = s.nodes[n.id];
    if (n.dead || !st) continue;
    const next = g.edges.filter((e) => e.from === n.id).map((e) => g.nodes.find((x) => x.id === e.to)!), has = (...ks: Kind[]) => next.some((x) => ks.includes(x.kind));
    if (n.kind === "router" && next.length === 1) add("warn", n, `${name(n)} has only one model to choose from`, "Connect a small model beside the large one, so easy steps cost less.", "agent-operations");
    if (n.kind === "router" && !next.length) add("fail", n, `${name(n)} has no model behind it`, "Connect it to at least one model server.", "agent-operations", { label: "Add a model", add: "model" });
    if (n.kind !== "agent") continue;
    if (!has("model", "router")) { add("fail", n, `${name(n)} has no model to think with`, "An agent is a model in a loop. Connect it to a model server or a model router.", "agents", { label: "Add a model", add: "model" }); continue; }
    const a = st.agent, steps = stepsOf(n);
    if (!a || a.tasks < 0.001) continue;
    const mine = a.step ** steps;
    if (a.lost > 0.01) add("fail", n, `${pct(a.lost)} of the tasks given to ${name(n)} are lost`,
      n.resume ? "Something it depends on fails even after three tries. Look for the part that's down or full." : `Each task makes about ${Math.round(a.calls)} calls, and one failed call loses all the work so far. Saving progress lets it try again from the last step.`,
      "agent-reliability", n.resume ? undefined : { label: "Save progress", set: { resume: true } });
    if (a.harm > 0.005) {
      const guard = has("guard"), people = next.find((x) => x.kind === "human");
      add(a.harm > 0.02 ? "fail" : "warn", n, `${pct(a.harm)} of tasks end in a harmful action`,
        !people ? "It can act on a wrong answer with nobody looking. Let a person approve the riskiest tasks, or make its tools read-only." : shareOf(people) < RISKY ? `About ${pct(RISKY)} of tasks could do damage, and people see only ${pct(shareOf(people))}.` : !guard ? "Text it reads can contain instructions planted by someone else. Check that text before the agent sees it." : "Fewer mistakes is the way down from here. Let it check its own work.",
        "agent-safety", !people ? { label: "Add human approval", add: "human" } : !guard && shareOf(people) >= RISKY ? { label: "Add a guardrail", add: "guard" } : undefined);
    }
    if (n.maxSteps === undefined) add("warn", n, `${name(n)} has no step limit`, "A few tasks in every hundred go round in circles, and each one pays for hundreds of steps. Stop them and hand them to a person.", "agent-reliability", { label: `Stop after ${steps * 3} steps`, set: { maxSteps: steps * 3 } });
    else if (n.maxSteps < steps * 2) add("warn", n, `${name(n)} gives up too early`, `A typical task takes ${steps} steps and many need twice that, but it stops after ${n.maxSteps}.`, "agent-reliability", { label: `Allow ${steps * 3} steps`, set: { maxSteps: steps * 3 } });
    if (mine < 0.93 && a.correct < 0.9) add(mine < 0.75 ? "fail" : "warn", n, `${name(n)} gets ${pct(1 - mine)} of tasks wrong, with no error`,
      !has("tools", "vector") ? "It's answering from memory. Give it tools or documents, so that it can look things up."
        : n.check ? `Each step is right ${(a.step * 100).toFixed(1)}% of the time, and ${steps} in a row have to be. Use a better model for hard steps, or split the work into shorter tasks.`
        : `Each step is right ${(a.step * 100).toFixed(1)}% of the time, and ${steps} in a row have to be. Let it check its own work.`,
      "agent-reliability", !has("tools", "vector") ? { label: "Add a tool server", add: "tools" } : n.check ? undefined : { label: "Check its work", set: { check: true } });
    if (steps > 10 && !has("memory")) add("warn", n, `${name(n)} sends its whole history on every step`, `By the end of a task that's about ${steps + 1},000 tokens a call. Notes kept in a memory make each call shorter.`, "agent-context", { label: "Add a memory", add: "memory" });
    if (a.seconds > 3 && g.edges.some((e) => e.to === n.id && ["service", "fn"].includes(g.nodes.find((x) => x.id === e.from)!.kind)))
      add("warn", n, `People wait ${span(a.seconds)} for ${name(n)}`, "A page can't stay open that long. Accept the task, put it in a queue, and show progress.", "agent-orchestration");
    const kit = next.find((x) => x.kind === "tools");
    if (kit?.dead && a.lost <= 0.01) add("fail", n, `${name(n)} can't reach its tools`, `About ${pct(TOOL_SHARE)} of its steps need one, so work is waiting or wrong.`, "agent-tools");
  }
  return out;
}
