import { describe, expect, it } from "vitest";
import { changesDesign, clean, decode, encode, fromHash, linkTo } from "./codec";
import { diagnose } from "./diagnose";
import { settle } from "./engine";
import { PRESETS } from "./presets";
import type { Graph } from "./types";

describe("codec", () => {
  it("round-trips a design, including non-ASCII labels", () => {
    const d = { graph: structuredClone(PRESETS["news-feed"].graph) as Graph, traffic: PRESETS["news-feed"].traffic };
    d.graph.nodes[0].label = "Büro 東京";
    const back = decode(encode(d))!;
    expect(back.graph.nodes[0].label).toBe("Büro 東京");
    expect(back.graph.edges).toEqual(d.graph.edges);
    expect(back.traffic).toEqual(d.traffic);
  });
  it("round-trips every example, with all settings", () => {
    for (const p of Object.values(PRESETS)) {
      const d = { graph: structuredClone(p.graph) as Graph, traffic: p.traffic };
      const back = decode(encode(d))!;
      expect(back.graph).toEqual(JSON.parse(JSON.stringify(d.graph)));
      expect(back.traffic).toEqual(d.traffic);
    }
  });
  it("reads a design back from its own link, and ignores other hashes", () => {
    const { graph, traffic } = PRESETS["cache-aside"];
    const url = new URL(linkTo({ graph, traffic }), "https://x.test");
    expect(url.pathname).toBe("/playground");
    expect(fromHash(url.hash)?.graph.nodes.map((n) => n.id)).toEqual(graph.nodes.map((n) => n.id));
    expect(fromHash("#main")).toBeNull();
    expect(fromHash("")).toBeNull();
  });
  it("loads a design when a link arrives or is left, but not for in-page links", () => {
    const at = (hash: string) => `https://x.test/playground${hash}`;
    expect(changesDesign(at(""), at("#d=abc"))).toBe(true);
    expect(changesDesign(at("#d=abc"), at("#d=xyz"))).toBe(true);
    expect(changesDesign(at("#d=abc"), at(""))).toBe(true);
    expect(changesDesign(at("#d=abc"), at("#main"))).toBe(false);
    expect(changesDesign(at(""), at("#main"))).toBe(false);
    expect(changesDesign(at("#main"), at(""))).toBe(false);
  });
  it("drops invalid parts and rejects rubbish", () => {
    expect(decode("%%%")).toBeNull();
    expect(clean({ graph: { nodes: [] } })).toBeNull();
    const c = clean({ graph: {
      nodes: [{ id: "u", kind: "client" }, { id: "a", kind: "service", instances: 1e9, x: "no" }, { id: "z", kind: "constructor" }],
      edges: [{ from: "u", to: "a" }, { from: "a", to: "u" }, { from: "a", to: "ghost" }],
    }, traffic: { rps: -5 } })!;
    expect(c.graph.nodes.map((n) => n.id)).toEqual(["u", "a"]);
    expect(c.graph.nodes[1].instances).toBe(60);
    expect(c.graph.edges).toHaveLength(1);
    expect(c.traffic.rps).toBe(10);
  });
});

describe("diagnose", () => {
  const run = (id: keyof typeof PRESETS, rps: number, dead?: string, read?: number) => {
    const p = PRESETS[id];
    const graph = { ...p.graph, nodes: p.graph.nodes.map((n) => ({ ...n, dead: n.id === dead })) } as Graph;
    const traffic = { ...p.traffic, rps, read: read ?? p.traffic.read };
    return diagnose(graph, traffic, settle(graph, traffic));
  };
  it("reports a healthy system", () => expect(run("cache-aside", 5000)[0].level).toBe("good"));
  it("blames a dead cache for database overload", () =>
    expect(run("cache-aside", 12000, "cache").some((f) => /cache in front of it is down/.test(f.detail))).toBe(true));
  it("suggests caching for reads and sharding for writes", () => {
    expect(run("load-balanced", 2900, undefined, 0.99).find((f) => f.node === "db")).toBeUndefined();
    const g = PRESETS["load-balanced"].graph;
    const big = { ...g, nodes: g.nodes.map((n) => (n.kind === "service" ? { ...n, instances: 10 } : n)) } as Graph;
    const at = (read: number) => { const t = { rps: 9000, read, static: 0, retries: 0 }; return diagnose(big, t, settle(big, t)).find((f) => f.node === "db")!.lesson; };
    expect(at(0.95)).toBe("caching");
    expect(at(0.1)).toBe("sharding");
  });
});
