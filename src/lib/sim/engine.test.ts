import { describe, expect, it } from "vitest";
import { initSim, settle, step } from "./engine";
import { edgeProblem, makeNode as n } from "./kinds";
import { PRESETS } from "./presets";
import { breakEach, ceiling, tidy } from "./analyse";
import { CHALLENGES, grade, missingPart, repaired } from "./challenges";
import type { Graph, Traffic } from "./types";

const t = (rps: number, o: Partial<Traffic> = {}): Traffic => ({ rps, read: 1, static: 0, retries: 0, ...o });
const kill = (g: Graph, id: string): Graph => ({ ...g, nodes: g.nodes.map((x) => (x.id === id ? { ...x, dead: true } : x)) });

describe("engine", () => {
  const { graph } = PRESETS["single-server"];

  it("serves everything below capacity and drops the excess above it", () => {
    expect(settle(graph, t(500)).metrics.errorRate).toBeLessThan(0.001);
    expect(settle(graph, t(4000)).metrics.errorRate).toBeCloseTo(0.75, 1);
  });

  it("raises tail latency before it raises errors", () => {
    const low = settle(graph, t(300)).metrics;
    const high = settle(graph, t(980)).metrics;
    expect(high.errorRate).toBeLessThan(0.001);
    expect(high.p99).toBeGreaterThan(low.p99);
  });

  it("load balancers route around a dead server", () => {
    const g = PRESETS["load-balanced"].graph;
    expect(settle(kill(g, "app-2"), t(1500)).metrics.errorRate).toBeLessThan(0.001);
  });

  it("a cache shields the database and losing it exposes the database", () => {
    const { graph: g, traffic } = PRESETS["cache-aside"];
    expect(settle(g, traffic).metrics.errorRate).toBeLessThan(0.001);
    const hurt = settle(kill(g, "cache"), traffic);
    expect(hurt.metrics.errorRate).toBeGreaterThan(0.2);
    expect(hurt.nodes.db.util).toBeGreaterThan(1);
  });

  it("a restarted cache starts cold and warms up", () => {
    const { graph: g, traffic } = PRESETS["cache-aside"];
    let s = settle(kill(g, "cache"), traffic, 5);
    s = step(g, traffic, s);
    const cold = s.nodes.db.in;
    for (let i = 0; i < 200; i++) s = step(g, traffic, s);
    expect(s.nodes.db.in).toBeLessThan(cold / 2);
  });

  it("a dead file store fails only the CDN misses", () => {
    const { graph: g, traffic } = PRESETS["cdn-origin"];
    const e = settle(kill(g, "files"), traffic).metrics.errorRate;
    expect(e).toBeGreaterThan(0.02);
    expect(e).toBeLessThan(0.08);
  });

  it("promotes a replica when the primary dies", () => {
    const g: Graph = {
      nodes: [n("client", "u", 0, 0), n("service", "a", 0, 0), n("db", "p", 0, 0), n("replica", "r", 0, 0)],
      edges: [{ from: "u", to: "a" }, { from: "a", to: "p" }, { from: "p", to: "r" }],
    };
    expect(settle(kill(g, "p"), t(500, { read: 0.5 })).metrics.errorRate).toBeLessThan(0.001);
    expect(settle(kill({ ...g, edges: g.edges.slice(0, 2) }, "p"), t(500, { read: 0.5 })).metrics.errorRate).toBeCloseTo(1);
  });

  it("adding replica copies does not add write capacity", () => {
    const g = (instances: number): Graph => ({
      nodes: [n("client", "u", 0, 0), n("service", "a", 0, 0, { instances: 5 }), n("db", "p", 0, 0), n("replica", "r", 0, 0, { instances })],
      edges: [{ from: "u", to: "a" }, { from: "a", to: "p" }, { from: "p", to: "r" }],
    });
    const load = t(1000, { read: 0 });
    expect(settle(g(4), load).nodes.r.util).toBeCloseTo(settle(g(1), load).nodes.r.util);
  });

  it("queue depth grows when workers are too slow", () => {
    const { graph: g } = PRESETS["async-queue"];
    expect(settle(g, t(3000, { read: 0.5 })).nodes.queue.queue).toBeLessThan(10);
    expect(settle(g, t(5500, { read: 0.1 })).nodes.queue.queue).toBeGreaterThan(1000);
  });

  it("retries amplify an overload and a gateway contains it", () => {
    const g: Graph = { nodes: graph.nodes, edges: graph.edges };
    const calm = settle(g, t(2000)).metrics.offered;
    const storm = settle(g, t(2000, { retries: 3 })).metrics.offered;
    expect(storm).toBeGreaterThan(calm * 1.5);
  });

  it("autoscaling recovers from an overload", () => {
    const g: Graph = { ...graph, nodes: graph.nodes.map((x) => (x.id === "app" ? { ...x, autoscale: true } : x)) };
    let s = initSim(g);
    for (let i = 0; i < 20; i++) s = step(g, t(3000), s);
    expect(s.metrics.errorRate).toBeGreaterThan(0);
    for (let i = 0; i < 200; i++) s = step(g, t(3000), s);
    expect(s.metrics.errorRate).toBeLessThan(0.001);
  });

  it("fails cleanly with nothing connected", () => {
    const s = settle({ nodes: [n("client", "u", 0, 0)], edges: [] }, t(100));
    expect(s.metrics.errorRate).toBe(1);
    expect(Number.isFinite(s.metrics.p99)).toBe(true);
  });

  it("rejects bad edges", () => {
    expect(edgeProblem(graph, "db", "app")).toBeTruthy();
    expect(edgeProblem(graph, "users", "app")).toMatch(/already/);
  });
});

describe("presets", () => {
  it.each(Object.entries(PRESETS))("%s is healthy at its default traffic", (_, p) => {
    for (const e of p.graph.edges) expect(edgeProblem({ ...p.graph, edges: [] }, e.from, e.to)).toBeNull();
    const s = settle(p.graph, p.traffic as Traffic, 40);
    const hot = p.graph.nodes.filter((x) => s.nodes[x.id].util > 0.97).map((x) => `${x.id} ${s.nodes[x.id].util.toFixed(2)}`);
    expect(hot.filter((h) => !/^(workers?|writers|delivery|transcode|matching|payments|notify|batch|fan-out|email|indexer|projector|model|suggestions) /.test(h))).toEqual([]);
    expect(s.metrics.errorRate).toBeLessThan(0.01);
    for (const x of p.graph.nodes) if (x.kind === "queue") expect(s.nodes[x.id].queue).toBeLessThan(100);
  });
});

describe("challenges", () => {
  it.each(CHALLENGES)("$id: start fails, solution passes", (c) => {
    expect(grade(c.start, c).pass).toBe(false);
    const v = grade(c.solution, c);
    expect(v.checks.filter((k) => !k.pass)).toEqual([]);
  });
});

describe("newer components", () => {
  const { graph: two, traffic: tt } = PRESETS["two-regions"];
  const set = (g: Graph, id: string, p: object): Graph => ({ ...g, nodes: g.nodes.map((x) => (x.id === id ? { ...x, ...p } : x)) });

  it("DNS keeps sending users to a dead target until its answers expire", () => {
    const hurt = kill(two, "lb-a");
    let s = initSim(two);
    for (let i = 0; i < 30; i++) s = step(hurt, tt, s);
    expect(s.metrics.errorRate).toBeCloseTo(0.5, 1);
    for (let i = 0; i < 40; i++) s = step(hurt, tt, s);
    expect(s.metrics.errorRate).toBeLessThan(0.01);
  });
  it("calls between regions are slower, and a local replica avoids them", () => {
    const g = PRESETS["load-balanced"].graph;
    const far = set(g, "db", { region: 1 });
    expect(settle(far, t(500)).metrics.p50).toBeGreaterThan(settle(g, t(500)).metrics.p50 + 60);
  });
  it("a firewall keeps junk away from the app", () => {
    const { graph: g, traffic } = PRESETS["under-attack"];
    const s = settle(g, traffic as Traffic);
    expect(s.nodes.firewall.in).toBeCloseTo(23_000, -2);
    expect(s.nodes.app.in).toBeLessThan(4_000);
  });
  it("a breaker turns a failing dependency into a reduced answer", () => {
    const { graph: g, traffic } = PRESETS["circuit-breaker"];
    const on = settle(kill(g, "suggestions"), traffic).metrics;
    const off = settle(kill(set(g, "shop", { breaker: false }), "suggestions"), traffic).metrics;
    expect(on.errorRate).toBeLessThan(0.01);
    expect(on.degraded).toBeGreaterThan(0.5);
    expect(off.errorRate).toBeGreaterThan(0.5);
  });
  it("write-behind sends the database far fewer writes", () => {
    const { graph: g, traffic } = PRESETS["write-behind"];
    expect(settle(g, traffic).nodes.db.util).toBeLessThan(settle(set(g, "memory", { mode: "through" }), traffic).nodes.db.util / 2);
  });
  it("one slow stream consumer doesn't hold up the others", () => {
    const { graph: g, traffic } = PRESETS["event-backbone"];
    const s = settle(set(g, "email", { slow: 10 }), traffic);
    expect(s.nodes.events.lag.email).toBeGreaterThan(1000);
    expect(s.nodes.events.lag.indexer).toBeLessThan(10);
    expect(s.metrics.errorRate).toBeLessThan(0.01);
  });
  it("functions scale to their limit, start cold and cost nothing when idle", () => {
    const g: Graph = { nodes: [n("client", "u", 0, 0), n("fn", "f", 0, 0, { instances: 20 })], edges: [{ from: "u", to: "f" }] };
    expect(step(g, t(500), initSim(g)).metrics.p99).toBeGreaterThan(500);
    expect(settle(g, t(500)).metrics.p99).toBeLessThan(100);
    expect(settle(g, t(2000)).metrics.errorRate).toBeCloseTo(0.5, 1);
    expect(settle(g, t(0)).metrics.cost).toBe(0);
  });
  it("synchronous replication stops writes when every replica is gone", () => {
    const g: Graph = { nodes: [n("client", "u", 0, 0), n("service", "a", 0, 0), n("db", "p", 0, 0, { sync: true }), n("replica", "r", 0, 0)], edges: [{ from: "u", to: "a" }, { from: "a", to: "p" }, { from: "p", to: "r" }] };
    expect(settle(g, t(300, { read: 0.5 })).metrics.errorRate).toBeLessThan(0.001);
    expect(settle(kill(g, "r"), t(300, { read: 0.5 })).metrics.errorRate).toBeCloseTo(0.5);
  });
  it("a load balancer can favour bigger targets", () => {
    const c = CHALLENGES.find((x) => x.id === "mixed-fleet")!;
    const s = settle(c.solution, c.traffic);
    expect(s.nodes.small.util).toBeCloseTo(s.nodes.big.util, 2);
  });
  it("every number stays finite whatever is broken", () => {
    for (const p of Object.values(PRESETS)) for (const v of p.graph.nodes) {
      const s = settle(set(kill(p.graph, v.id), p.graph.nodes[1].id, { slow: 20 }), { ...p.traffic, attack: 5000 } as Traffic, 3);
      for (const x of Object.values({ ...s.metrics, agents: 0, ...s.metrics.agents })) expect(Number.isFinite(x)).toBe(true);
      expect(s.metrics.errorRate).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("real systems", () => {
  const get = (id: string) => CHALLENGES.find((x) => x.id === id)!;
  const change = (g: Graph, id: string, p: object): Graph => ({ ...g, nodes: g.nodes.map((x) => (x.id === id ? { ...x, ...p } : x)) });
  it("draws only connections the canvas allows", () => {
    for (const c of CHALLENGES.filter((x) => x.real)) for (const g of [c.start, c.solution])
      for (const e of g.edges) expect([c.id, e, edgeProblem({ ...g, edges: g.edges.filter((x) => x !== e) }, e.from, e.to)]).toEqual([c.id, e, null]);
  });
  it("names only parts that exist in its bad days", () => {
    for (const c of CHALLENGES) for (const id of [...(c.keep ?? []), ...(c.drills ?? []).flatMap((d) => d.ids ?? [])])
      for (const g of [c.start, c.solution]) expect(g.nodes.map((n) => n.id)).toContain(id);
  });
  it("notices model calls lost in a burst, unless something paces them or there are enough GPUs", () => {
    const c = get("support-agents"), g = c.solution;
    const direct: Graph = { nodes: g.nodes.filter((x) => x.id !== "steps" && x.id !== "caller"), edges: [...g.edges.filter((e) => ![e.from, e.to].some((x) => x === "steps" || x === "caller")), { from: "agents", to: "model" }] };
    const failed = (d: Graph) => grade(d, c).checks.filter((k) => !k.pass).map((k) => k.label);
    expect(failed(direct)).toEqual(["Finishes its background work"]);
    expect(failed(change(direct, "model", { instances: 40 }))).toEqual([expect.stringMatching(/^Cost/)]);
  });
  it("fails a mainframe fed faster than it can work", () =>
    expect(grade(change(get("tax-deadline").solution, "filing", { instances: 3 }), get("tax-deadline")).pass).toBe(false));
  it("fails a bank whose only spare copy is in the region it loses", () => {
    const c = get("bank-region"), off = c.solution.nodes.filter((x) => x.id !== "copy-a");
    const g = { nodes: off, edges: c.solution.edges.filter((e) => e.to !== "copy-a") };
    expect(grade(g, c).checks.find((k) => k.label === "Survives losing any region")!.pass).toBe(false);
    expect(grade(change(c.solution, "ledger", { sync: false }), c).pass).toBe(false);
  });
  it("needs the breaker on bad days", () => {
    const c = get("friday-night");
    const g = change(change(c.solution, "orders-1", { breaker: false }), "orders-2", { breaker: false });
    expect(grade(g, c).checks.find((k) => k.label === "Card provider is down")!.pass).toBe(false);
  });
  it("undoes a rehearsed bad day before marking, and keeps slowness that belongs to the brief", () => {
    const c = get("stadium-tour"), broken = change(c.solution, "payments", { slow: 20 });
    expect(missingPart(broken, c)).toBe("payments");
    expect(missingPart(repaired(broken, c), c)).toBeNull();
    const s = get("supplier-down");
    expect(repaired(change(s.start, "payments", { slow: 2 }), s).nodes.find((x) => x.id === "payments")!.slow).toBe(20);
  });
});

describe("challenge rules", () => {
  const c = CHALLENGES.find((x) => x.id === "gpu-bill")!;
  it("rejects a design that removes or changes part of the brief", () => {
    const cut = { nodes: c.solution.nodes.filter((x) => x.id !== "model"), edges: c.solution.edges.filter((e) => e.to !== "model") };
    expect(grade(cut, c).pass).toBe(false);
    expect(grade({ ...c.solution, nodes: c.solution.nodes.map((x) => (x.id === "model" ? { ...x, share: 0 } : x)) }, c).pass).toBe(false);
  });
});

describe("analysis", () => {
  it("finds the limit, the weakest part and what users depend on", () => {
    const { graph: g } = PRESETS["single-server"];
    const top = ceiling(g, t(100));
    expect(top.rps).toBeGreaterThan(950);
    expect(top.rps).toBeLessThan(1_100);
    expect(top.firstId).toBe("app");
    expect(breakEach(PRESETS["load-balanced"].graph, t(1000)).find((l) => l.id === "app-1")!.error).toBeLessThan(0.01);
  });
  it("tidying keeps every part and connection, with no overlaps", () => {
    for (const p of Object.values(PRESETS)) for (const tall of [false, true]) {
      const g = tidy(p.graph, tall);
      expect(g.edges).toEqual(p.graph.edges);
      const at = g.nodes.map((x) => `${x.x},${x.y}`);
      expect(new Set(at).size).toBe(at.length);
    }
  });
});
