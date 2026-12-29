import { makeNode } from "./sim/kinds";
import type { Graph, Traffic } from "./sim/types";

export interface Inputs { users: number; reads: number; writes: number; size: number; peak: number; years: number; copies: number }
export const SCENARIOS = {
  social: { name: "Social feed", inputs: { users: 50e6, reads: 40, writes: 2, size: 1_000, peak: 3, years: 5, copies: 3 } },
  chat: { name: "Chat", inputs: { users: 100e6, reads: 40, writes: 40, size: 300, peak: 2.5, years: 5, copies: 3 } },
  photos: { name: "Photos", inputs: { users: 10e6, reads: 60, writes: 2, size: 1.5e6, peak: 3, years: 5, copies: 3 } },
  shop: { name: "Shop", inputs: { users: 1e6, reads: 30, writes: 1, size: 5_000, peak: 5, years: 3, copies: 3 } },
} satisfies Record<string, { name: string; inputs: Inputs }>;

export function estimate(v: Inputs) {
  const average = (v.users * (v.reads + v.writes)) / 86_400;
  const peak = average * v.peak;
  const peakReads = ((v.users * v.reads) / 86_400) * v.peak;
  const peakWrites = ((v.users * v.writes) / 86_400) * v.peak;
  const perDay = v.users * v.writes * v.size;
  return {
    average, peak, peakReads, peakWrites, perDay,
    stored: perDay * 365 * v.years * v.copies,
    egress: peakReads * v.size,
    cache: v.users * v.reads * v.size * 0.2,
    servers: Math.max(1, Math.ceil(peak / 600)),
  };
}

/** A starting design that carries the estimated peak, split into slices when it is very large. */
export function designFor(v: Inputs): { graph: Graph; traffic: Traffic; slices: number } {
  const r = estimate(v);
  const slices = Math.max(1, Math.ceil(r.peak / 100_000));
  const rps = Math.max(10, Math.round(r.peak / slices));
  const read = r.peakReads / (r.peakReads + r.peakWrites);
  const servers = Math.ceil(rps / 600);
  const groups = Math.ceil(servers / 60);
  const dbLoad = (rps * (1 - read) * 2 + rps * read * 0.1) / 0.75;
  const shards = Math.min(8, Math.max(1, Math.ceil(dbLoad / 32_000)));
  const size = [1, 2, 4, 8].find((s) => s * 4_000 * shards >= dbLoad) ?? 8;
  const names = (n: number, stem: string) => Array.from({ length: n }, (_, i) => (n > 1 ? `${stem}-${i + 1}` : stem));
  const apps = names(groups, "app"), dbs = names(shards, "db");
  return {
    slices,
    traffic: { rps, read, static: 0, retries: 0 },
    graph: {
      nodes: [
        makeNode("client", "users", 0, 110),
        makeNode("lb", "lb", 200, 110, { instances: Math.min(4, Math.ceil(rps / 35_000)) }),
        ...apps.map((id, i) => makeNode("service", id, 400, i * 110 + (groups === 1 ? 110 : 0), { instances: Math.ceil(servers / groups) })),
        makeNode("cache", "cache", 600, 0, { instances: Math.ceil((rps * read) / 60_000) || 1 }),
        ...dbs.map((id, i) => makeNode("db", id, 600, 110 * (i + 1), { size })),
      ],
      edges: [
        { from: "users", to: "lb" },
        ...apps.flatMap((a) => [{ from: "lb", to: a }, { from: a, to: "cache" }, ...dbs.map((d) => ({ from: a, to: d }))]),
      ],
    },
  };
}
