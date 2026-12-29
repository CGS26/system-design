"use client";
import type { ComponentType } from "react";
import { BloomLab, EvictionLab, HashingLab } from "./data-labs";
import { BackoffLab, BalancingLab, LimiterLab } from "./traffic-labs";
import { QuorumLab, RaftLab } from "./cluster-labs";
import { BreakerLab, HandshakeLab, QueueingLab, StampedeLab, TailLab } from "./flow-labs";
import { CountingLab, GeoLab, LsmLab, SearchLab, ShardKeyLab, VectorLab } from "./store-labs";
import { CommitLab, ConflictLab, DeliveryLab, GossipLab, GroupsLab, IsolationLab, WindowsLab } from "./agree-labs";
import { AccuracyLab, ContextLab } from "./agent-labs";
import type { LabSlug } from "@/lib/labs";

const MAP: Record<LabSlug, ComponentType> = {
  "consistent-hashing": HashingLab, "load-balancing": BalancingLab, "rate-limiting": LimiterLab, "cache-eviction": EvictionLab,
  quorum: QuorumLab, raft: RaftLab, "bloom-filter": BloomLab, "retry-backoff": BackoffLab,
  queueing: QueueingLab, "tail-latency": TailLab, handshakes: HandshakeLab, "cache-stampede": StampedeLab, "circuit-breaker": BreakerLab,
  "shard-keys": ShardKeyLab, "lsm-tree": LsmLab, "text-search": SearchLab, geohash: GeoLab, "counting-uniques": CountingLab, "vector-search": VectorLab,
  isolation: IsolationLab, "delivery-guarantees": DeliveryLab, "consumer-groups": GroupsLab, "late-events": WindowsLab, "commit-or-undo": CommitLab, "merge-conflicts": ConflictLab, gossip: GossipLab,
  "agent-accuracy": AccuracyLab, "agent-context": ContextLab,
};
export function Lab({ slug }: { slug: LabSlug }) {
  const C = MAP[slug];
  return <C />;
}
