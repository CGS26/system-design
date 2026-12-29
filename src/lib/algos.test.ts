import { describe, expect, it } from "vitest";
import { accesses, balance, bloomBits, bloomRate, buildRing, limit, modOwner, newRaft, raftStep, retryStorm, ringOwner, runCache, type Raft } from "./algos";

const keys = Array.from({ length: 2000 }, (_, i) => `user:${i}`);

describe("consistent hashing", () => {
  it("moves about 1/n of keys, while mod moves most", () => {
    const four = ["a", "b", "c", "d"], five = [...four, "e"];
    const r4 = buildRing(four, 100), r5 = buildRing(five, 100);
    const ring = keys.filter((k) => ringOwner(r4, k) !== ringOwner(r5, k));
    expect(ring.length / keys.length).toBeGreaterThan(0.1);
    expect(ring.length / keys.length).toBeLessThan(0.3);
    expect(ring.every((k) => ringOwner(r5, k) === "e")).toBe(true);
    expect(keys.filter((k) => modOwner(four, k) !== modOwner(five, k)).length / keys.length).toBeGreaterThan(0.7);
  });
});

describe("load balancing", () => {
  it("queue-aware policies beat round robin when one server is slow", () => {
    const o = { servers: 5, load: 0.8, slow: 0.4 };
    const rr = balance("round-robin", o).p99;
    expect(balance("least-connections", o).p99).toBeLessThan(rr / 2);
    expect(balance("two-choices", o).p99).toBeLessThan(rr / 2);
  });
});

describe("rate limiting", () => {
  const edge = [...Array(10)].map((_, i) => 0.9 + i * 0.009).concat([...Array(10)].map((_, i) => 1 + i * 0.009));
  const count = (b: boolean[]) => b.filter(Boolean).length;
  it("fixed windows allow a double burst at the boundary, sliding ones don't", () => {
    expect(count(limit("fixed-window", edge, 10, 10))).toBe(20);
    expect(count(limit("sliding-window", edge, 10, 10))).toBe(10);
  });
  it("token buckets allow the burst then settle at the rate", () => {
    const steady = Array.from({ length: 400 }, (_, i) => i / 40);
    const n = count(limit("token-bucket", steady, 5, 10));
    expect(n).toBeGreaterThanOrEqual(58);
    expect(n).toBeLessThanOrEqual(60);
  });
});

describe("cache eviction", () => {
  const ratio = (p: "LRU" | "LFU" | "FIFO", pattern: Parameters<typeof accesses>[0]) => runCache(p, accesses(pattern), 40).hits / 2000;
  it("matches the known behaviour of each policy", () => {
    expect(ratio("LRU", "loop")).toBe(0);
    expect(ratio("LFU", "scan")).toBeGreaterThan(ratio("LRU", "scan"));
    expect(ratio("LRU", "popular")).toBeGreaterThan(ratio("FIFO", "popular"));
    expect(ratio("LRU", "shift")).toBeGreaterThan(ratio("LFU", "shift"));
  });
});

describe("bloom filter", () => {
  it("never misses an added word and errs near the predicted rate", () => {
    const m = 4000, k = 5, n = 400;
    const bits = new Set(keys.slice(0, n).flatMap((w) => bloomBits(w, m, k)));
    const has = (w: string) => bloomBits(w, m, k).every((b) => bits.has(b));
    expect(keys.slice(0, n).every(has)).toBe(true);
    const wrong = keys.slice(n).filter(has).length / (keys.length - n);
    expect(Math.abs(wrong - bloomRate(m, k, n))).toBeLessThan(0.02);
  });
});

describe("backoff", () => {
  it("jitter finishes with less total work than synchronised retries", () => {
    const j = retryStorm("jitter", 300, 20), e = retryStorm("exponential", 300, 20), n = retryStorm("none", 300, 20);
    expect(j.recovered).toBe(300);
    expect(j.total).toBeLessThan(e.total);
    expect(e.total).toBeLessThan(n.total);
  });
});

describe("raft", () => {
  const run = (s: Raft, n: number) => { for (let i = 0; i < n; i++) s = raftStep(s); return s; };
  const leaders = (s: Raft) => s.nodes.filter((n) => n.up && n.role === "leader");
  it("elects exactly one leader and replaces it when it dies", () => {
    let s = run(newRaft(), 400);
    expect(leaders(s)).toHaveLength(1);
    const old = leaders(s)[0];
    s = run({ ...s, nodes: s.nodes.map((n) => (n.id === old.id ? { ...n, up: false } : n)) }, 500);
    expect(leaders(s)).toHaveLength(1);
    expect(leaders(s)[0].term).toBeGreaterThan(old.term);
  });
  it("elects nobody without a majority", () => {
    const s = newRaft();
    expect(leaders(run({ ...s, nodes: s.nodes.map((n) => ({ ...n, up: n.id < 2 })) }, 600))).toHaveLength(0);
  });
  it("never has two leaders in one term, even across a partition", () => {
    let s = newRaft();
    const seen = new Map<number, number>();
    for (let i = 0; i < 2000; i++) {
      if (i === 300) s = { ...s, cut: true };
      if (i === 1200) s = { ...s, cut: false };
      s = raftStep(s);
      for (const l of leaders(s)) { expect(seen.get(l.term) ?? l.id).toBe(l.id); seen.set(l.term, l.id); }
    }
    expect(leaders(s)).toHaveLength(1);
  });
});
