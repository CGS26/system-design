import { describe, expect, it } from "vitest";
import { initSim, settle, step } from "./engine";
import { edgeProblem, makeNode as n } from "./kinds";
import { PRESETS } from "./presets";
import { CHALLENGES, grade } from "./challenges";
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
    const s = settle(p.graph, p.traffic, 30);
    const hot = p.graph.nodes.filter((x) => s.nodes[x.id].util > 0.97).map((x) => `${x.id} ${s.nodes[x.id].util.toFixed(2)}`);
    expect(hot.filter((h) => !/^(workers?|writers|delivery|transcode|matching|payments|notify) /.test(h))).toEqual([]);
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
