import { describe, expect, it } from "vitest";
import { fixFor, fold, nextKinds, smartAdd } from "./build";
import { diagnose } from "./diagnose";
import { settle } from "./engine";
import { PALETTE, KINDS, edgeProblem, makeNode } from "./kinds";
import { PRESETS } from "./presets";
import type { Graph, Kind, Traffic } from "./types";

const base = PRESETS["load-balanced"];
const flows = (g: Graph) => g.edges.map((e) => `${e.from}>${e.to}`).sort();
const valid = (g: Graph) => g.edges.every((e, i) => edgeProblem({ ...g, edges: g.edges.filter((_, j) => j !== i) }, e.from, e.to) === null);
const apart = (g: Graph) => g.nodes.every((a, i) => g.nodes.slice(i + 1).every((b) => Math.abs(a.x - b.x) >= 148 || Math.abs(a.y - b.y) >= 66));

describe("adding parts", () => {
  it("wires a cache to every app server", () => expect(flows(smartAdd(base.graph, "cache").graph)).toEqual(expect.arrayContaining(["app-1>cache", "app-2>cache", "app-3>cache"])));
  it("puts a CDN between users and the load balancer", () => {
    const f = flows(smartAdd(base.graph, "cdn").graph);
    expect(f).toEqual(expect.arrayContaining(["users>cdn", "cdn>lb"]));
    expect(f).not.toContain("users>lb");
  });
  it("gives a new app server the same job as the others", () => expect(flows(smartAdd(base.graph, "service").graph)).toEqual(expect.arrayContaining(["lb>app", "app>db"])));
  it("lets app servers read from a new replica", () => expect(flows(smartAdd(base.graph, "replica").graph)).toEqual(expect.arrayContaining(["db>replica", "app-1>replica"])));
  it.each(PALETTE)("%s leaves every example valid, still serving and without overlaps", (kind) => {
    for (const [id, p] of Object.entries(PRESETS)) for (const tall of [false, true]) {
      const a = smartAdd(p.graph, kind as Kind, tall);
      expect(valid(a.graph), `${id} + ${kind}`).toBe(true);
      expect(a.graph.nodes.length).toBe(p.graph.nodes.length + 1);
      if (!tall && apart(p.graph)) expect(apart(a.graph), `${id} + ${kind} overlaps`).toBe(true);
    }
  });
  it("offers only parts that can be connected", () => {
    for (const k of PALETTE) { const { likely, rest } = nextKinds(k); expect([...likely, ...rest].sort()).toEqual([...KINDS[k].to].sort()); }
  });
});

describe("one-click fixes", () => {
  const cure = (graph: Graph, traffic: Traffic) => {
    let g = graph;
    for (let i = 0; i < 8; i++) {
      const s = settle(g, traffic, 40);
      if (s.metrics.errorRate < 0.01) return { g, clicks: i, s };
      const fix = diagnose(g, traffic, s).map((f) => fixFor(g, f, s)).find(Boolean);
      if (!fix) return { g, clicks: -1, s };
      g = fix.graph;
    }
    return { g, clicks: -1, s: settle(g, traffic, 40) };
  };
  it.each([5_000, 20_000, 60_000])("bring the starting design back to health at %i requests a second", (rps) => {
    const r = cure(base.graph, { ...base.traffic, rps });
    expect(r.clicks, JSON.stringify(r.s.metrics)).toBeGreaterThan(0);
  });
  it("start a design from nothing", () => {
    const g: Graph = { nodes: [makeNode("client", "users", 0, 0)], edges: [] };
    expect(cure(g, { ...base.traffic, rps: 500 }).clicks).toBeGreaterThan(0);
  });
  it("bring a dead part back", () => {
    const g = { ...base.graph, nodes: base.graph.nodes.map((n) => (n.id === "db" ? { ...n, dead: true } : n)) };
    expect(cure(g, base.traffic).clicks).toBe(1);
  });
  it("say the same thing once", () => {
    const t = { ...base.traffic, rps: 5_000 }, s = settle(base.graph, t, 40);
    const servers = fold(diagnose(base.graph, t, s)).filter((f) => f.lesson === "scaling");
    expect(servers).toHaveLength(1);
    expect(servers[0].also).toBe(2);
  });
});
