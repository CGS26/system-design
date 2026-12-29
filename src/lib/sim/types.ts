export type Kind =
  | "client" | "cdn" | "lb" | "gateway" | "service" | "cache"
  | "db" | "replica" | "queue" | "worker" | "blob" | "search"
  | "dns" | "waf" | "socket" | "fn" | "auth" | "nosql" | "stream" | "scheduler"
  | "model" | "vector" | "warehouse" | "push" | "external" | "coord" | "monitor";

export type CacheMode = "aside" | "through" | "behind";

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
  /** Region index. Calls between regions take longer. */
  region?: number;
  /** Degraded hardware or a bad deploy: this many times slower than normal. */
  slow?: number;
  /** Seconds a request will wait here before giving up. */
  wait?: number;
  /** Compute only: stop calling optional dependencies that keep failing, and carry on without them. */
  breaker?: boolean;
  /** Load balancer only: send more to targets with more room. */
  weighted?: boolean;
  /** Cache only: how writes are handled. */
  mode?: CacheMode;
  /** Primary only: wait for a replica before confirming a write. */
  sync?: boolean;
  /** Key-value store only: ask a majority of copies, not just one. */
  quorum?: boolean;
  /** Share of calls that use this dependency, 0..1. */
  share?: number;
  /** Worker only: messages written for each one read. */
  fanout?: number;
  /** Scheduler only: jobs per second while a batch runs. */
  rate?: number;
  /** DNS only: use the first target and keep the rest in reserve. */
  standby?: boolean;
  /** DNS only: seconds before clients notice that a target is gone. */
  ttl?: number;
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
  /** Junk requests per second from attackers. */
  attack?: number;
}

export type Pattern = "steady" | "daily" | "spikes" | "growth";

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
  /** Seconds since this component went down. */
  downFor: number;
  /** 1 just after new function instances start, falling to 0. */
  cold: number;
  /** Share of requests that succeed from here down. */
  path: number;
  /** Seconds left before each tripped breaker tries again, by dependency. */
  open: Record<string, number>;
  /** Messages each consumer of a stream has still to read. */
  lag: Record<string, number>;
}

export interface Metrics {
  offered: number;
  goodput: number;
  errorRate: number;
  throttled: number;
  /** Share of answers that left something out because a dependency failed. */
  degraded: number;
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
