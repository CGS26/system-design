"use client";
import type { ComponentType } from "react";
import { BloomLab, EvictionLab, HashingLab } from "./data-labs";
import { BackoffLab, BalancingLab, LimiterLab } from "./traffic-labs";
import { QuorumLab, RaftLab } from "./cluster-labs";
import type { LabSlug } from "@/lib/labs";

const MAP: Record<LabSlug, ComponentType> = {
  "consistent-hashing": HashingLab, "load-balancing": BalancingLab, "rate-limiting": LimiterLab, "cache-eviction": EvictionLab,
  quorum: QuorumLab, raft: RaftLab, "bloom-filter": BloomLab, "retry-backoff": BackoffLab,
};
export function Lab({ slug }: { slug: LabSlug }) {
  const C = MAP[slug];
  return <C />;
}
