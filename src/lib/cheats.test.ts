import { describe, expect, it } from "vitest";
import { CHEAT_GROUPS, SHEETS } from "./cheats";
import { SUMS, duration, nines, parseAmount, partsOf } from "./sums";

describe("cheat sheets", () => {
  it("has a cell for every heading, a link for every row, and no repeated rows", () => {
    for (const s of SHEETS) {
      for (const r of s.rows) expect([s.id, r[0], r.length]).toEqual([s.id, r[0], s.head.length]);
      expect(s.links).toHaveLength(s.rows.length);
      expect(new Set(s.rows.map((r) => r[0])).size).toBe(s.rows.length);
      if (s.scale) expect(s.scale).toHaveLength(s.rows.length);
      expect(s.rows.flat().join()).not.toContain("@");
    }
    expect(new Set(SHEETS.map((s) => s.id)).size).toBe(SHEETS.length);
    expect(SHEETS.map((s) => CHEAT_GROUPS.indexOf(s.group))).toEqual(SHEETS.map((s) => CHEAT_GROUPS.indexOf(s.group)).toSorted((a, b) => a - b));
  });
});

describe("sums", () => {
  const run = (id: string, over: Record<string, string> = {}) => {
    const s = SUMS.find((x) => x.id === id)!;
    return s.run(Object.fromEntries(Object.entries(s.fields).map(([k, f]) => [k, parseAmount(over[k] ?? f.start, f.unit)!])));
  };
  it("reads numbers the way people write them", () => {
    expect(parseAmount("10M", "count")).toBe(10e6);
    expect(parseAmount("1,500", "count")).toBe(1500);
    expect(parseAmount("1.5 kb", "bytes")).toBe(1500);
    expect(parseAmount("99.9", "percent")).toBeCloseTo(0.999);
    expect(parseAmount("2 s", "time")).toBe(2000);
    for (const [t, u] of [["", "count"], ["-4", "count"], ["ten", "count"], ["120%", "percent"], ["5 ms", "bytes"], ["1.2.3", "count"], ["5constructor", "count"]] as const) expect(parseAmount(t, u)).toBeNull();
  });
  it("uses every field in its text, and starts with something readable", () => {
    for (const s of SUMS) {
      expect(partsOf(s.text).flatMap((p) => p.field ?? []).toSorted()).toEqual(Object.keys(s.fields).toSorted());
      expect(run(s.id).value).not.toMatch(/\?|NaN|Infinity/);
    }
  });
  it("gets known answers right", () => {
    expect(run("rate")).toEqual({ value: "6.9k/s", note: "2.3k/s on average" });
    expect(run("servers", { rate: "6,000" }).value).toBe("10");
    expect(run("storage").value).toBe("110 TB");
    expect(run("bandwidth")).toEqual({ value: "1 GB/s", note: "8 Gbit/s, a CDN's job" });
    expect(run("in-flight").value).toBe("300");
    expect(run("cache").value).toBe("3 ms");
    expect(run("chain").value).toBe("99.501%");
    expect(run("spares").value).toBe("99.99%");
    expect(run("quorum").value).toBe("Overlaps");
    expect(run("quorum", { w: "1", r: "1" }).value).toBe("May be stale");
    expect(run("agent").value).toBe("60%");
    expect(run("tokens").value).toBe("$12,000");
  });
  it("explains input that can't work", () => {
    expect(run("servers", { each: "0" }).value).toBe("?");
    expect(run("quorum", { w: "5" }).note).toMatch(/only 3/);
    expect(run("chain", { count: "1.5" }).value).toBe("?");
  });
  it("never rounds a target up to perfect", () => {
    expect(nines(0.99999)).toBe("99.999%");
    expect(nines(0.5)).toBe("50%");
    expect(duration(0.001 * 30 * 86_400)).toBe("43 min");
  });
});
