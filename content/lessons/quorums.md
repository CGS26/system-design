---
title: Quorums
summary: Three numbers that let you tune freshness against speed.
---
In a leaderless store, a write goes to several copies and a read asks several. Three numbers control it.

- **N**: how many copies exist
- **W**: how many must confirm a write
- **R**: how many you ask when reading

If **R + W > N**, the copies you read from must overlap the copies last written to, so at least one has the newest value.

```lab quorum
```

## Common settings for N = 3

| W | R | Result |
| --- | --- | --- |
| 2 | 2 | Fresh reads, and survives one failure. The usual choice |
| 3 | 1 | Fast reads. Writes stop if any copy is down |
| 1 | 3 | Fast writes. Reads stop if any copy is down |
| 1 | 1 | Fastest. May be out of date |

## Repairing copies

A copy that missed a write is fixed in the background.

- **Read repair**: a read notices an old copy and updates it.
- **Hinted handoff**: a neighbour holds the write until the missing machine returns.
- **Anti-entropy**: copies compare summaries now and then and fix the differences.

## The small print

An overlap doesn't make a store linearizable by itself. Two writes at the same moment, or a write that reached only one copy before failing, can still give surprising reads. When you need certainty, use [consensus](/learn/consensus).

If two copies disagree, something has to choose. **Last write wins** is simple and quietly drops data when clocks differ. **Version vectors** detect a true conflict and let the application merge it.

```quiz
Q: N = 5 and W = 3. What's the smallest R that guarantees overlap?
- 2
* 3
- 5
> R + W must be greater than 5, so R must be at least 3. This setup survives two failures.
```
