import { describe, expect, it } from "vitest";
import { CHALLENGES, grade } from "./challenges";
import { clean, decode, encode } from "./codec";
import { settle, step, initSim } from "./engine";
import { makeNode as n } from "./kinds";
import { shapeOf } from "./patterns";
import { DEFAULT_WORLD, MAX_REGIONS, addRegion, delayOf, distanceDelay, nameRegion, regionCode, removeRegion, worldOf } from "./world";
import type { Graph, Traffic, World } from "./types";

const t: Traffic = { rps: 500, read: 1, static: 0, retries: 0 };
const far = (world?: World): Graph => ({
  nodes: [n("client", "u", 0, 0), n("service", "app", 1, 0), n("db", "db", 2, 0, { region: 1 })],
  edges: [{ from: "u", to: "app" }, { from: "app", to: "db" }], ...(world && { world }),
});
const p50 = (g: Graph) => settle(g, t).metrics.p50;

describe("regions", () => {
  it("uses the delay the design sets", () => {
    const near = p50(far({ regions: ["X", "Y"], delay: { "0-1": 0 } }));
    expect(p50(far()) - near).toBeCloseTo(80, 0);
    expect(p50(far({ regions: ["X", "Y"], delay: { "0-1": 200 } })) - near).toBeCloseTo(200, 0);
  });
  it("estimates believable delays between cities", () => {
    expect(distanceDelay("Virginia", "Frankfurt")).toBeGreaterThan(75);
    expect(distanceDelay("Virginia", "Frankfurt")).toBeLessThan(105);
    expect(distanceDelay("London", "Frankfurt")).toBeLessThan(20);
    expect(distanceDelay("London", "constructor")).toBeNull();
  });
  it("sets delays when a region becomes a city, and stops at the limit", () => {
    let w = nameRegion(nameRegion(DEFAULT_WORLD, 0, "London"), 1, "Tokyo");
    expect(delayOf(w, 1, 0)).toBe(distanceDelay("London", "Tokyo"));
    expect(delayOf(w, 0, 2)).toBe(80);
    for (let i = 0; i < 9; i++) w = addRegion(w);
    expect(w.regions).toHaveLength(MAX_REGIONS);
    expect(new Set(w.regions).size).toBe(MAX_REGIONS);
  });
  it("gives each region a short code of its own", () => {
    const g = far({ regions: ["Region 1", "Region 2", "Tokyo", "Office"] });
    expect([0, 1, 2, 3].map((r) => regionCode(g, r))).toEqual(["R1", "R2", "TYO", "OFF"]);
  });
  it("keeps parts and delays lined up when one is removed", () => {
    const g: Graph = { ...far({ regions: ["P", "Q", "R"], delay: { "0-1": 10, "0-2": 20, "1-2": 30 } }) };
    g.nodes = [...g.nodes, n("cache", "c", 3, 0, { region: 2 })];
    const first = removeRegion(g, 0);
    expect(worldOf(first)).toMatchObject({ regions: ["Q", "R"], delay: { "0-1": 30 } });
    expect(first.nodes.map((x) => x.region ?? 0)).toEqual([0, 0, 0, 1]);
    const mid = removeRegion(g, 1);
    expect(worldOf(mid)).toMatchObject({ regions: ["P", "R"], delay: { "0-1": 20 } });
    expect(mid.nodes.map((x) => x.region ?? 0)).toEqual([0, 0, 0, 1]);
  });
});

describe("figures", () => {
  it("lets one instance's speed, time and price be replaced", () => {
    const g = far();
    g.nodes[1] = { ...g.nodes[1], cap: 100, price: 7 };
    const s = settle(g, t);
    expect(s.nodes.app.util).toBeCloseTo(5, 1);
    const cheap = settle(far(), t).metrics.cost - s.metrics.cost;
    expect(cheap).toBe(70 - 7);
    g.nodes[1] = { ...far().nodes[1], base: 520 };
    expect(p50(g)).toBeGreaterThan(500);
  });
  it("splits traffic by each group's weight", () => {
    const g: Graph = { nodes: [n("client", "a", 0, 0, { users: 3 }), n("client", "b", 0, 1), n("service", "app", 1, 0)], edges: [{ from: "a", to: "app" }, { from: "b", to: "app" }] };
    const s = settle(g, t);
    expect([s.nodes.a.in, s.nodes.b.in]).toEqual([375, 125]);
  });
  it("scales after the time the design sets", () => {
    const reach = (scaleAfter: number) => {
      const g: Graph = { nodes: [n("client", "u", 0, 0), n("service", "app", 1, 0, { autoscale: true })], edges: [{ from: "u", to: "app" }], world: { regions: ["A"], rules: { scaleAfter } } };
      let s = initSim(g);
      while (s.nodes.app.instances < 2 && s.t < 60) s = step(g, { ...t, rps: 3000 }, s);
      return s.t;
    };
    expect(reach(12) - reach(3)).toBeCloseTo(9, 0);
  });
  it("shapes traffic to the chosen peak", () => {
    const s = shapeOf({ ...t, pattern: "spikes", peak: 8, every: 40 });
    expect([s.at(10, s.peak, s.every), s.at(35, s.peak, s.every)]).toEqual([1, 8]);
  });
});

describe("saving and grading", () => {
  it("keeps every setting in a shared link", () => {
    const graph = far({ regions: ["London", "Tokyo"], delay: { "0-1": 131 }, rules: { coldStart: 90, scaleTarget: 0.5 } });
    graph.nodes[1] = { ...graph.nodes[1], cap: 321, base: 4.5, price: 12 };
    const d = { graph, traffic: { ...t, pattern: "growth" as const, peak: 4, every: 30 } };
    expect(decode(encode(d))).toEqual(d);
  });
  it("repairs bad settings", () => {
    const c = clean({ graph: { nodes: [{ id: "u", kind: "client", region: 9 }, { id: "a", kind: "service", cap: -4 }], world: { regions: ["", 5, "Z"], delay: { "0-1": 1e9, "7-8": 3 }, rules: { cacheWarm: 0, bogus: 1 } } }, traffic: { pattern: "constructor" } })!;
    expect(c.graph.world).toEqual({ regions: ["A", "B", "Z"], delay: { "0-1": 1000 }, rules: { cacheWarm: 1 } });
    expect(c.graph.nodes[0].region).toBe(2);
    expect(c.graph.nodes[1].cap).toBe(1);
    expect(c.traffic.pattern).toBeUndefined();
  });
  it("ignores changed figures when grading, so a challenge can't be bought", () => {
    for (const c of CHALLENGES) {
      const cheat: Graph = { ...c.start, world: { regions: ["A", "B", "C"], delay: { "0-1": 0 } }, nodes: c.start.nodes.map((x) => ({ ...x, cap: 1e6, base: 0.1, price: 0 })) };
      expect(grade(cheat, c).pass, c.id).toBe(false);
    }
  });
});
