---
title: Distributed key-value store
ask: Build the database itself. Store 100 TB across many machines and survive losing some.
level: Advanced
kind: Infrastructure
focus: Partitioning, replication
---
## What it must do

- `put(key, value)` and `get(key)` in a few milliseconds
- Grow by adding machines, without stopping
- Keep working when machines fail

No joins, no transactions across keys. Giving those up is what makes the rest possible.

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Data | 100 TB × 3 copies | 300 TB |
| Machines | 300 TB ÷ 2 TB each | 150 |
| Failures | Each fails about once in 3 years | One a week |

One failure a week means failure is routine. Repair has to be automatic.

## The design

```sim key-value-store
Each node holds a third of the keys, one copy only. Take one down and see why copies matter.
```

This page joins most of the lessons on storage and agreement into one machine.

## 1. Who holds which key?

Use [consistent hashing](/learn/consistent-hashing) with many virtual nodes each. A key belongs to the next three *different* machines around the ring, chosen from different racks, so that one power failure can't take all three.

## 2. How many must answer?

Use [quorums](/learn/quorums) with N = 3. W = 2 and R = 2 survives one failure and overlaps on reads. Let callers choose for each request: a shopping basket might write with W = 1, and a price might read with R = 3.

## 3. What about conflicts?

Two clients can write one key on both sides of a network split.

- **Last write wins** is simple and silently drops one.
- **Version vectors** notice that neither came first, keep both and let the caller merge.

Offer both, and make people choose knowingly.

## 4. Inside one machine

Use an LSM tree:

1. Append the write to a log on disk, so a crash loses nothing.
2. Put it in a sorted table in memory.
3. When that's full, write it out as a sorted file that never changes.
4. Merge files in the background.

A read checks memory, then files from newest to oldest. A Bloom filter for each file skips nearly all that don't have the key.

**Deleting** writes a marker called a tombstone. If you simply removed the value, an old copy on a machine that was offline would bring it back. Keep tombstones for longer than the longest repair takes.

## 5. Who is alive?

There's no central list. Each second, every machine swaps what it knows with a random other. This is **gossip**, and news reaches 150 machines in a few rounds. Machines are marked "suspect" before "dead", since a slow network looks just like a crash.

## 6. Repair

| Problem | Fix |
| --- | --- |
| Down for a minute | A neighbour keeps its writes and hands them over |
| Missed some writes | Reads notice and update it |
| Differences nobody reads | Compare Merkle trees, and copy only the ranges that differ |
| Gone for good | The other copies rebuild it on a new machine, slowly enough not to hurt users |

A **Merkle tree** is a tree of hashes. If the tops match, everything beneath matches. If not, follow only the branches that differ.

## What breaks

- **One very hot key.** It has three machines at most. Cache it in the client.
- **Merging falls behind.** Files pile up and reads slow down. Slow writes down before that happens.
- **Adding many machines at once.** Moving data competes with users, so add a few at a time.

## What we traded

No joins, no cross-key transactions, and answers that may be old unless you ask for more. In return it grows almost without limit and shrugs off weekly failures.
