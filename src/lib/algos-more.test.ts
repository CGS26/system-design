import { describe, expect, it } from "vitest";
import {
  allows, bookTrip, breakerRun, compareClocks, deliver, firstByte, geohash, gossip, groupPlan, hyperLogLog, like, lsmCompact, lsmGet, lsmPut,
  nearby, newLikes, newLsm, rank, shardReport, slowPage, stampede, syncLikes, vectorSearch, waitFactor, windows, type Likes, type Lsm,
} from "./algos-more";

describe("traffic labs", () => {
  it("matches the textbook M/M/1 wait and grows without limit", () => {
    expect(waitFactor(0.5, 1, 1)).toBeCloseTo(1);
    expect(waitFactor(0.9, 1, 1)).toBeCloseTo(9);
    expect(waitFactor(0.9, 10, 1)).toBeLessThan(1);
  });
  it("turns a 1% problem into a 63% one across 100 calls", () => {
    expect(slowPage(0.01, 100, false)).toBeCloseTo(0.634, 2);
    expect(slowPage(0.01, 100, true)).toBeLessThan(0.011);
  });
  it("counts handshake round trips", () => {
    const sum = (o: object) => Object.values(o).reduce((a: number, b: number) => a + b, 0);
    expect(sum(firstByte("tls12", 100, null))).toBe(400);
    expect(sum(firstByte("tls13", 100, null))).toBe(300);
    expect(sum(firstByte("tls13", 100, 10))).toBe(120);
  });
  it("guards against a stampede", () => {
    const none = stampede("none", 500, 300);
    expect(none.total).toBeGreaterThan(200);
    for (const g of ["single", "stale", "early"] as const) expect(stampede(g, 500, 300).total).toBeLessThan(6);
    expect(stampede("single", 500, 300).waited).toBeGreaterThan(100);
    expect(stampede("stale", 500, 300).waited).toBe(0);
    expect(stampede("early", 500, 300).waited).toBeLessThan(20);
  });
  it("a breaker saves timeouts and costs a little recovery time", () => {
    const o = { threshold: 5, cool: 5, from: 10, to: 30 };
    const off = breakerRun({ ...o, on: false }), on = breakerRun({ ...o, on: true });
    expect(off.timeouts).toBe(200);
    expect(on.timeouts).toBeLessThan(12);
    expect(off.recovery).toBe(0);
    expect(on.recovery).toBeLessThanOrEqual(5);
  });
});

describe("data labs", () => {
  it("shows what each shard key is bad at", () => {
    const peak = (v: number[]) => Math.max(...v) / v.reduce((a, b) => a + b, 0);
    expect(peak(shardReport("order").all)).toBeLessThan(0.16);
    expect(peak(shardReport("customer").all)).toBeGreaterThan(0.25);
    expect(peak(shardReport("date").today)).toBe(1);
    expect(peak(shardReport("country").all)).toBeGreaterThan(0.45);
    expect(peak(shardReport("salted").all)).toBeLessThan(peak(shardReport("customer").all));
    expect(shardReport("customer").customer).toBe(1);
    expect(shardReport("salted").customer).toBeLessThanOrEqual(4);
  });
  it("an LSM tree returns the newest version before and after compaction", () => {
    let s: Lsm = newLsm();
    for (const k of ["a", "b", "c", "d", "a", "e", "f", "g", "b"]) s = lsmPut(s, k);
    expect(s.files).toHaveLength(2);
    expect(lsmGet(s, "a", false).found).toBe(5);
    expect(lsmGet(s, "c", false).looked).toEqual([-1, 0, 1]);
    expect(lsmGet(s, "c", true).looked).toEqual([-1, 1]);
    const c = lsmCompact(s);
    expect(c.files).toHaveLength(1);
    expect(c.files[0].map((r) => r[0])).toEqual(["a", "b", "c", "d", "e", "f", "g"]);
    expect(lsmGet(c, "a", false).found).toBe(5);
    expect(lsmGet(c, "b", false).found).toBe(9);
    expect(lsmGet(c, "zz", false).found).toBeNull();
  });
  it("ranks rare words above common ones", () => {
    const docs = ["the cat and the dog", "the fox", "the the the the dog"];
    expect(rank(docs, "the fox", false).hits[0].doc).toBe(1);
    expect(rank(["caching pages"], "cache page", false).hits).toHaveLength(0);
    expect(rank(["caches pages"], "page", true).hits).toHaveLength(1);
  });
  it("neighbouring cells find what one cell misses", () => {
    const at = { x: 0.501, y: 0.501 };
    const one = nearby(at, 3, 0.1, false), nine = nearby(at, 3, 0.1, true);
    expect(one.found).toBeLessThan(one.exist);
    expect(nine.found).toBe(nine.exist);
    // Same convention as the real thing, checked against a published example.
    expect(geohash({ x: (-5.6 + 180) / 360, y: (42.6 + 90) / 180 }, 5)).toBe("ezs42");
  });
  it("estimates unique visitors within a few percent", () => {
    for (const n of [100, 5000, 100_000]) expect(Math.abs(hyperLogLog(n, 12).estimate - n) / n).toBeLessThan(0.06);
  });
  it("probing every list is exact, probing one is cheap", () => {
    const q = { x: 0.34, y: 0.34 };
    expect(vectorSearch(q, 9).recall).toBe(1);
    expect(vectorSearch(q, 1).checked).toBeLessThan(80);
    expect(vectorSearch(q, 1).recall).toBeLessThan(1);
  });
});

describe("agreement labs", () => {
  it("charges the right number of times", () => {
    expect(deliver("before", "early").charges).toBe(0);
    expect(deliver("after", "late").charges).toBe(2);
    for (const c of ["none", "early", "late"] as const) expect(deliver("keyed", c).charges).toBe(1);
  });
  it("extra consumers sit idle and a hot key limits the group", () => {
    expect(groupPlan(4, 6, false).idle).toBe(2);
    expect(groupPlan(8, 8, true).speedup).toBeLessThan(2.1);
    expect(groupPlan(8, 8, false).speedup).toBeGreaterThan(3);
  });
  it("waiting longer loses fewer late events", () => {
    expect(windows(10, 0).missed).toBeGreaterThan(windows(10, 5).missed);
    expect(windows(10, 20).missed).toBe(0);
  });
  it("trips end complete or fully undone", () => {
    for (const m of ["2pc", "saga"] as const) for (const t of ["none", "refuse", "crash"] as const) {
      const end = bookTrip(m, t).at(-1)!.parts;
      if (t === "refuse") expect(end).not.toContain("done"); else expect(end).toEqual(["done", "done", "done"]);
      expect(end).not.toContain("held");
    }
  });
  it("last write wins loses likes, a merged counter doesn't", () => {
    let s: Likes = newLikes();
    s = like(like(like(s, 0), 0), 1);
    expect(compareClocks(s.devices[0].clock, s.devices[1].clock)).toBe("conflict");
    s = syncLikes(s);
    expect(s.devices[0].lww).toBe(1);
    expect(s.devices[1].counts[0] + s.devices[1].counts[1]).toBe(3);
    expect(compareClocks(like(s, 1).devices[0].clock, like(s, 1).devices[1].clock)).toBe("second");
  });
  it("gossip reaches everyone in few rounds", () => {
    const g = gossip(200, 2, 0.2);
    expect(g.known.at(-1)).toBe(g.live);
    expect(g.known.length).toBeLessThan(14);
  });
  it("isolation levels stop the anomalies they should", () => {
    expect(allows("dirty", "committed")).toBe(false);
    expect(allows("lost", "committed")).toBe(true);
    expect(allows("skew", "snapshot")).toBe(true);
    expect(allows("skew", "serializable")).toBe(false);
  });
});
