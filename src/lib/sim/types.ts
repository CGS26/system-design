export type Kind =
  | "client" | "cdn" | "lb" | "gateway" | "service" | "cache"
  | "db" | "replica" | "queue" | "worker" | "blob" | "search";

export interface SimNode {
  id: string;
  kind: Kind;
  label?: string;
  x: number;
  y: number;
  /** Horizontal copies. Primaries scale by `size` instead. */
  instances: number;
  /** Vertical size multiplier, used by databases. */
  size?: number;
  /** Hit ratio 0..1 for cdn and cache. */
  hit?: number;
  /** Admitted requests per second, gateway only. */
  limit?: number;
  autoscale?: boolean;
  dead?: boolean;
}

export interface SimEdge { from: string; to: string }
export interface Graph { nodes: SimNode[]; edges: SimEdge[] }

export interface Traffic {
  rps: number;
  /** Share of requests that read, 0..1. */
  read: number;
  /** Share of reads that are static files, 0..1. */
  static: number;
  /** Extra attempts a client makes when a request fails. */
  retries: number;
}

export interface NodeState {
  in: number;
  util: number;
  queue: number;
  dropped: number;
  ok: number;
  instances: number;
  p50: number;
  p99: number;
  /** 0 when a cache has just come up empty, 1 when fully warm. */
  warm: number;
  scaleClock: number;
}

export interface Metrics {
  offered: number;
  goodput: number;
  errorRate: number;
  throttled: number;
  p50: number;
  p99: number;
  cost: number;
}

export interface SimState {
  t: number;
  nodes: Record<string, NodeState>;
  /** Requests per second on each edge, keyed "from>to". */
  flow: Record<string, number>;
  metrics: Metrics;
}
