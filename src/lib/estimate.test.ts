import { expect, it } from "vitest";
import { SCENARIOS, designFor, estimate } from "./estimate";
import { settle } from "./sim/engine";
import { compact, bytes, pct, fromLog, toLog } from "./format";
import { CARDS } from "./cards";

it("matches a hand calculation", () => {
  const r = estimate({ users: 86_400_000, reads: 9, writes: 1, size: 1000, peak: 2, years: 1, copies: 3 });
  expect(r.average).toBe(10_000);
  expect(r.peak).toBe(20_000);
  expect(r.peakWrites).toBeCloseTo(2_000);
  expect(r.perDay).toBe(86.4e9);
  expect(bytes(r.stored)).toBe("94.6 TB");
});
it("formats edge values", () => {
  expect([0, 999, 1000, 1234, 99_950, 999_600, 2e9].map(compact)).toEqual(["0", "999", "1k", "1.2k", "100k", "1M", "2B"]);
  expect([0, 0.0004, 0.012, 0.5].map(pct)).toEqual(["0%", "<0.1%", "1.2%", "50%"]);
  expect(fromLog(toLog(12_000, 100, 1e6), 100, 1e6)).toBe(12_000);
});
it("flashcard ids are unique", () => expect(new Set(CARDS.map((c) => c.id)).size).toBe(CARDS.length));
it.each(Object.entries(SCENARIOS))("the %s estimate opens a design that copes", (_, s) => {
  const d = designFor(s.inputs);
  expect(settle(d.graph, d.traffic).metrics.errorRate).toBeLessThan(0.01);
});
