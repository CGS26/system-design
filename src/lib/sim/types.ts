export type Kind =
  | "client" | "cdn" | "lb" | "gateway" | "service" | "cache"
  | "db" | "replica" | "queue" | "worker" | "blob" | "search"
  | "dns" | "waf" | "socket" | "fn" | "auth" | "nosql" | "stream" | "scheduler"
  | "model" | "vector" | "warehouse" | "push" | "external" | "coord" | "monitor"
  | "agent" | "tools" | "memory" | "guard" | "human" | "router";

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
  /** Worker: messages written for each one read. Agent: parts it splits a task into for the agents after it. */
  fanout?: number;
  /** Scheduler only: jobs per second while a batch runs. */
  rate?: number;
  /** DNS only: use the first target and keep the rest in reserve. */
  standby?: boolean;
  /** DNS only: seconds before clients notice that a target is gone. */
  ttl?: number;
  /** Your own figures in place of the standard ones: requests a second, milliseconds, and dollars a month, each for one instance. */
  cap?: number;
  base?: number;
  price?: number;
  /** Users only: how much of the traffic comes from here, relative to other groups. */
  users?: number;
  /** Firewall only: share of junk it fails to recognise. */
  leak?: number;
  /** Scheduler only: seconds between batches, and how long each lasts. */
  every?: number;
  lasts?: number;
  /** Agent only: steps a typical task needs, and how many it may take before it must stop. */
  steps?: number;
  maxSteps?: number;
  /** Agent only: reviews its own work, and saves progress so a failed call is tried again from there. */
  check?: boolean;
  resume?: boolean;
  /** Tool server only: can look things up but change nothing. */
  readonly?: boolean;
  /** Model only: a smaller one, quicker and cheaper but worse at hard steps. */
  tier?: "small";
  /** Router only: share of steps sent to small models. */
  easy?: number;
}

export interface SimEdge { from: string; to: string }

/** Timings that apply across the whole design. */
export interface Rules {
  /** Seconds of high load before autoscaling adds instances. */
  scaleAfter: number;
  /** How busy autoscaling aims to keep each instance, 0..1. */
  scaleTarget: number;
  /** Milliseconds a new function instance takes to start. */
  coldStart: number;
  /** Seconds a tripped circuit breaker waits before trying again. */
  breakerWait: number;
  /** Milliseconds after which a circuit breaker counts a call as failed. */
  breakerSlow: number;
  /** Seconds an empty cache takes to fill. */
  cacheWarm: number;
}
export interface World {
  regions: string[];
  /** Round trip in milliseconds between two regions, keyed by index: "0-1". */
  delay?: Record<string, number>;
  rules?: Partial<Rules>;
}
export interface Graph { nodes: SimNode[]; edges: SimEdge[]; world?: World }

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
  /** How traffic changes over time, how high it goes, and how many seconds each round lasts. */
  pattern?: Pattern;
  peak?: number;
  every?: number;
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
  /** Agent only: how fast it takes on work, 0..1, slowing down when what it needs is full. */
  pace: number;
  agent?: AgentState;
}

/** How an agent's tasks turn out, including those of the agents it hands work to. */
export interface AgentState {
  /** Tasks a second. */
  tasks: number;
  /** Of the tasks accepted, the share answered correctly, dropped because something failed, and ended in a harmful action. */
  correct: number;
  lost: number;
  harm: number;
  /** Chance that a single step is right. */
  step: number;
  /** Typical seconds for a task, and model calls and tokens it uses. */
  seconds: number;
  calls: number;
  tokens: number;
}
export interface AgentMetrics extends AgentState {
  /** Dollars a month for the parts that serve agents, for each correct task. */
  each: number;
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
  /** Only when agents have work. None of this shows up in the error rate. */
  agents?: AgentMetrics;
}

export interface SimState {
  t: number;
  nodes: Record<string, NodeState>;
  /** Requests per second on each edge, keyed "from>to". */
  flow: Record<string, number>;
  metrics: Metrics;
}
