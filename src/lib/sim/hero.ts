import { makeNode as n } from "./kinds";
import type { Graph, Traffic } from "./types";

export const HERO_GOAL = 50_000;
export type Fix = "servers" | "cache" | "cdn";
export const heroTraffic = (rps: number): Traffic => ({ rps, read: 0.985, static: 0.6, retries: 0 });

export function heroGraph(fixes: readonly Fix[]): Graph {
  const has = (f: Fix) => fixes.includes(f);
  const nodes = [
    n("client", "users", 0, 60), n("lb", "balancer", 400, 60),
    n("service", has("servers") ? "app ×40" : "app ×4", 600, 60, { instances: has("servers") ? 40 : 4 }), n("db", "database", 800, 120),
  ];
  // Stable ids, so toggling a fix doesn't reset the running simulation.
  nodes[2] = { ...nodes[2], id: "app", label: nodes[2].id };
  const edges = [{ from: "balancer", to: "app" }, { from: "app", to: "database" }];
  if (has("cdn")) { nodes.push(n("cdn", "cdn", 200, 60)); edges.push({ from: "users", to: "cdn" }, { from: "cdn", to: "balancer" }); }
  else edges.push({ from: "users", to: "balancer" });
  if (has("cache")) { nodes.push(n("cache", "cache", 800, 0)); edges.push({ from: "app", to: "cache" }); }
  return { nodes, edges };
}
