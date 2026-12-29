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

## Seeing the overlap

With N = 3, W = 2, R = 2:

```text
write reaches   A  B  .
read asks       .  B  C     B has the new value
```

However you choose two for the write and two for the read, at least one machine is in both groups. The read gets one new and one old answer, compares versions and returns the newer.

## Latency depends on the slowest you wait for

The coordinator sends to all N and returns once enough have answered. With W = 2 of 3, you wait for the *second* fastest, so one slow machine does no harm. With W = 3 you always wait for the slowest. This makes a middle setting faster in practice as well as safer.

## Availability, worked out

If each machine is up 99% of the time:

| Setting (N = 3) | Works if | Available |
| --- | --- | --- |
| Needs 1 | Any one is up | 99.9999% |
| Needs 2 | Two are up | 99.97% |
| Needs 3 | All are up | 97.0% |

Asking for *all* copies is worse than having only one.

## Sloppy quorums

During a network split you may not reach enough of the *right* machines. A **strict** quorum refuses. A **sloppy** one lets other machines hold the write for them, as hinted handoff. Writes stay available, but the overlap rule no longer holds, since a read may ask the proper owners before they've received the data. Know which one your database uses.

## Across data centres

Cassandra lets you choose for each request:

| Level | Meaning |
| --- | --- |
| `ONE` | Any single copy |
| `QUORUM` | A majority over all data centres. Waits for distance |
| `LOCAL_QUORUM` | A majority in this data centre. Fast, and others catch up |
| `EACH_QUORUM` | A majority in every one. Slow and strict |

`LOCAL_QUORUM` for both reads and writes is the usual choice. Users in one place see their own writes, and other regions are slightly behind.

## Merkle trees

How do two copies with a billion rows find the few that differ? Each builds a tree of hashes. Leaves are hashes of small ranges, and each parent is a hash of its children. Compare the tops. If they match, you're finished. If not, go down only the branches that differ. A handful of comparisons finds the range to copy.

## Deletes are awkward

If you delete a value while one copy is offline, that copy returns and "repairs" the others by bringing the value back. So a delete writes a marker, called a **tombstone**, that wins like any newer value. It's removed after a grace period, ten days by default in Cassandra. A machine that has been away longer than that must be wiped and rebuilt, not simply reconnected.

## Quorums inside consensus

[Raft](/learn/consensus) uses the same overlap idea: any two majorities share a member. The difference is that Raft also has a leader and an order, so it gives you linearizable operations. Plain quorums give you overlapping reads and writes, and nothing about order.

```quiz
Q: N = 5 and W = 3. What's the smallest R that guarantees overlap?
- 2
* 3
- 5
> R + W must be greater than 5, so R must be at least 3. This setup survives two failures.
Q: Why is a delete stored as a tombstone rather than simply removed?
- To allow undo
* Otherwise a copy that missed the delete would bring the value back
- Disks can't delete
> Missing data looks the same as data not received yet. The marker records that the absence is deliberate.
```
