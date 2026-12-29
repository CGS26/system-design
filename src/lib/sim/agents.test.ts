import { describe, expect, it } from "vitest";
import { chainOf, promptSizes, qualityOf, workOf, type Setting } from "./agents";
import { breakEach, ceiling } from "./analyse";
import { fixFor, smartAdd } from "./build";
import { CHALLENGES, grade } from "./challenges";
import { clean } from "./codec";
import { diagnose } from "./diagnose";
import { settle } from "./engine";
import { edgeProblem, makeNode } from "./kinds";
import { PRESETS } from "./presets";
import type { Graph, SimNode, Traffic } from "./types";

const base: Setting = { steps: 8, limit: 24, small: 0, grounded: true, toolOk: 1, acts: true, guard: false, human: 0 };
const change = (g: Graph, id: string, p: Partial<SimNode>): Graph => ({ ...g, nodes: g.nodes.map((x) => (x.id === id ? { ...x, ...p } : x)) });
const problem = (id: string) => CHALLENGES.find((c) => c.id === id)!;
const failed = (g: Graph, id: string) => grade(g, problem(id)).checks.filter((k) => !k.pass).map((k) => k.label);

describe("how well an agent works", () => {
  it("gets more wrong the longer the task, and fewer when it checks itself", () => {
    expect(qualityOf({ ...base, steps: 20, limit: 60 }).correct).toBeLessThan(qualityOf(base).correct - 0.08);
    expect(qualityOf({ ...base, check: true }).correct).toBeGreaterThan(qualityOf(base).correct + 0.04);
  });
  it("only pays for a small model in mistakes once the easy steps run out", () => {
    const at = (small: number) => qualityOf({ ...base, routed: true, small }).correct;
    expect(at(0.7)).toBe(at(0));
    expect(at(1)).toBeLessThan(at(0.7) - 0.05);
  });
  it("is made safer by each layer, and can't do harm with read-only tools", () => {
    const h = (p: Partial<Setting>) => qualityOf({ ...base, ...p }).harm;
    expect(h({ guard: true })).toBeLessThan(h({}));
    expect(h({ human: 0.2 })).toBeLessThan(h({}) / 5);
    expect(h({ acts: false })).toBe(0);
  });
  it("wastes work with no limit, and sends less with a memory", () => {
    expect(workOf({ steps: 8 }).calls).toBeGreaterThan(workOf({ steps: 8, limit: 24 }).calls * 1.3);
    expect(workOf({ steps: 24, limit: 80, memory: true }).tokens).toBeLessThan(workOf({ steps: 24, limit: 80 }).tokens / 3);
  });
});

describe("agent labs", () => {
  it("matches the sums in the lessons", () => {
    expect(chainOf(20, 0.95, "none").at(-1)).toBeCloseTo(0.36, 2);
    for (const [n, last, all] of [[5, 6, 20], [10, 11, 65], [20, 21, 230], [40, 41, 860]]) { const p = promptSizes(n, 1, "all"); expect([p.at(-1), p.reduce((a, b) => a + b, 0)]).toEqual([last, all]); }
  });
  it("keeps notes the smallest and never sends more than everything", () => {
    for (const per of [0.5, 2, 5]) { const t = (k: "all" | "summary" | "notes") => promptSizes(40, per, k).reduce((a, b) => a + b, 0); expect(t("notes")).toBeLessThan(t("summary")); expect(t("summary")).toBeLessThanOrEqual(t("all")); }
  });
});

describe("agents in a design", () => {
  const { graph: g, traffic } = PRESETS["agent-guarded"] as { graph: Graph; traffic: Traffic };
  const run = (x: Graph, t = traffic) => settle(x, t, 40);
  it("is wrong without raising the error rate", () => {
    const p = PRESETS["agent-loop"] as { graph: Graph; traffic: Traffic }, m = settle(p.graph, p.traffic).metrics;
    expect(m.errorRate).toBe(0);
    expect(m.agents!.correct).toBeLessThan(0.9);
  });
  it("waits for a model that's down when progress is saved, and loses the work when it isn't", () => {
    const off = change(g, "model", { dead: true });
    expect(run(off).nodes.tasks.queue).toBeGreaterThan(20);
    expect(run(off).metrics.agents).toBeUndefined();
    expect(run(change(off, "agent", { resume: undefined })).metrics.agents!.lost).toBe(1);
  });
  it("slows down for a full model and keeps the backlog in the queue", () => {
    const p = PRESETS["agent-loop"] as { graph: Graph; traffic: Traffic };
    const s = settle(change(p.graph, "agent", { instances: 5 }), { ...p.traffic, rps: 200 }, 40);
    expect(s.nodes.model.util).toBeGreaterThan(0.85);
    expect(s.metrics.agents!.lost).toBeLessThan(0.01);
    expect(s.nodes.tasks.queue).toBeGreaterThan(50);
    // Here people run out before the GPUs do.
    expect(ceiling(g, traffic).first).toBe("approval");
    expect(ceiling(g, traffic).rps).toBeLessThan(400);
  });
  it("says what each lost part does to the work", () => {
    const loss = Object.fromEntries(breakEach(g, traffic).map((l) => [l.id, l.agents]));
    expect(loss.model).toBe("Agents wait");
    expect(loss.agent).toBe("Agents wait");
    expect(loss.memory).toBeUndefined();
  });
  it("puts a new router between the agent and its model", () => {
    const { graph: r } = smartAdd(g, "router");
    expect(r.edges).toContainEqual({ from: "agent", to: "router" });
    expect(r.edges).toContainEqual({ from: "router", to: "model" });
    expect(r.edges.some((e) => e.from === "agent" && e.to === "model")).toBe(false);
  });
  it("can be made sound with the suggested fixes alone", () => {
    let x = change(problem("agent-refunds").start, "agent", { maxSteps: undefined, resume: undefined });
    const t = problem("agent-refunds").traffic;
    for (let i = 0; i < 8; i++) {
      const s = run(x, t), fix = diagnose(x, t, s).map((f) => fixFor(x, f, s)).find(Boolean);
      if (!fix) break;
      x = fix.graph;
      for (const e of x.edges) expect(edgeProblem({ ...x, edges: x.edges.filter((y) => y !== e) }, e.from, e.to)).toBeNull();
    }
    const m = run(x, t).metrics.agents!;
    expect(m.correct).toBeGreaterThan(0.88);
    expect(m.harm).toBeLessThan(0.005);
  });
  it("survives being shared, with every setting intact", () => {
    const x = change(change(g, "agent", { fanout: 3, maxSteps: undefined }), "tools", { readonly: true });
    const y = { ...x, nodes: [...x.nodes, makeNode("model", "mini", 0, 0, { tier: "small" }), makeNode("router", "r", 0, 0, { easy: 0.4 })] };
    expect(clean(JSON.parse(JSON.stringify({ graph: y, traffic })))!.graph).toEqual(JSON.parse(JSON.stringify(y)));
  });
});

describe("agent problems", () => {
  it("draws only connections the canvas allows", () => {
    for (const c of CHALLENGES.filter((x) => x.agents)) for (const g of [c.start, c.solution])
      for (const e of g.edges) expect([c.id, e, edgeProblem({ ...g, edges: g.edges.filter((x) => x !== e) }, e.from, e.to)]).toEqual([c.id, e, null]);
  });
  it("needs people and a second look to stop bad refunds", () => {
    const { solution: g } = problem("agent-refunds");
    expect(failed(change(g, "approval", { share: 0.05 }), "agent-refunds")).toContain("Harmful actions under 0.2%");
    expect(failed(change(g, "refunds", { readonly: true }), "agent-refunds")).toContain("Keeps every part of the brief");
    expect(failed(change(g, "agent", { steps: 1 }), "agent-refunds")).toContain("Keeps every part of the brief");
  });
  it("can't be paid for with GPUs alone, or with a memory alone", () => {
    const { start } = problem("agent-tokens");
    for (const instances of [4, 5, 8, 16, 22]) expect(failed(change(start, "model", { instances }), "agent-tokens")).not.toEqual([]);
    const m = smartAdd(start, "memory").graph;
    for (const instances of [3, 4, 5, 6, 7, 8]) expect([instances, failed(change(m, "model", { instances }), "agent-tokens")]).not.toEqual([instances, []]);
  });
  it("loses claims if progress isn't saved", () =>
    expect(failed(change(problem("agent-outage").solution, "agent", { resume: undefined }), "agent-outage")).toContain("The model is down"));
});
