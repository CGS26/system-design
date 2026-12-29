export const LABS = [
  { slug: "consistent-hashing", title: "Consistent hashing", ask: "What happens to your data when you add a server?", lesson: "consistent-hashing", minutes: 4 },
  { slug: "load-balancing", title: "Load balancing", ask: "One server is slow. Which algorithm notices?", lesson: "load-balancing", minutes: 4 },
  { slug: "rate-limiting", title: "Rate limiting", ask: "Four limiters, the same traffic. Who gets through?", lesson: "rate-limiting", minutes: 5 },
  { slug: "cache-eviction", title: "Cache eviction", ask: "The cache is full. What should it forget?", lesson: "caching", minutes: 4 },
  { slug: "quorum", title: "Quorum reads and writes", ask: "How many copies must agree before you can trust a read?", lesson: "quorums", minutes: 5 },
  { slug: "raft", title: "Leader election", ask: "Kill the leader. Watch the others replace it.", lesson: "consensus", minutes: 6 },
  { slug: "bloom-filter", title: "Bloom filter", ask: "How can a few bits remember thousands of words?", lesson: "indexing", minutes: 4 },
  { slug: "retry-backoff", title: "Retries and backoff", ask: "Why do polite clients still knock a server over?", lesson: "resilience", minutes: 3 },
] as const;
export type LabSlug = (typeof LABS)[number]["slug"];
