import { describe, expect, it } from "vitest";
import { CASE_ORDER, LESSON_ORDER } from "./curriculum";
import { INTERVIEWS, asChallenge, blank, closeness, parseAmount, score, type Answers } from "./interviews";
import { grade } from "./sim/challenges";
import { makeNode } from "./sim/kinds";

describe("interviews", () => {
  it.each(INTERVIEWS)("$slug: the model answer earns 100, and an empty one 0", (i) => {
    const v = grade(i.solution, asChallenge(i));
    expect(v.checks.filter((c) => !c.pass), JSON.stringify(v.checks)).toEqual([]);
    const best: Answers = { needs: i.needs.flatMap((x, k) => (x.key ? [k] : [])), estimates: i.estimates.map((e) => String(e.answer)), decisions: i.decisions.map((d) => d.right), graph: i.solution };
    expect(score(i, best, v).total).toBe(100);
    expect(score(i, blank(i), grade(asChallenge(i).start, asChallenge(i))).total).toBeLessThan(20);
    expect(score(i, blank(i), null).total).toBe(0);
  });
  it.each(INTERVIEWS)("$slug: is well formed", (i) => {
    expect(CASE_ORDER).toContain(i.slug);
    expect(i.needs.filter((x) => x.key)).toHaveLength(3);
    expect(i.needs).toHaveLength(6);
    for (const d of i.decisions) { expect(LESSON_ORDER).toContain(d.lesson); expect(d.options[d.right]).toBeTruthy(); }
  });
  it("accepts a key-value store in place of a database with a replica", () => {
    const i = INTERVIEWS[0];
    const g = { nodes: [...i.solution.nodes.filter((x) => !["links", "copy"].includes(x.id)), makeNode("nosql", "links", 600, 110, { instances: 6 })], edges: [...i.solution.edges.filter((e) => ![e.from, e.to].some((x) => ["links", "copy"].includes(x))), { from: "redirect", to: "links" }] };
    const v = grade(g, asChallenge(i));
    expect(v.checks.filter((c) => !c.pass), JSON.stringify(v.checks)).toEqual([]);
  });
  it("reads numbers the way people write them", () => {
    expect(["12k", "12,000", "1.2 million", "~3 TB", "2m", "5 thousand", "", "lots", "80 GB"].map(parseAmount)).toEqual([12000, 12000, 1.2e6, 3, 2e6, 5000, null, null, 80]);
  });
  it("marks estimates by order of magnitude", () => {
    expect([12000, 6000, 24000, 4000, 1000, null].map((x) => closeness(x, 12000))).toEqual([1, 1, 1, 0.5, 0, 0]);
  });
});
