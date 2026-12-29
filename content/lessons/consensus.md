---
title: Consensus and leader election
summary: How a group of machines agrees on one answer when any of them might fail.
---
Some decisions need exactly one answer. Who is the leader? Who holds this lock? Was this order accepted? Consensus algorithms let several machines agree even when some crash. **Raft** is the easiest to follow.

## Raft in four rules

1. Time is divided into numbered **terms**, with at most one leader each.
2. Followers expect regular heartbeats. One that hears nothing for a random time asks for votes.
3. Each node votes once per term. A **majority** wins.
4. The leader sends each write to its followers. Once a majority has it, the write is **committed** and won't be lost.

```lab raft
```

Try cutting off nodes 1 and 2 and sending writes. The smaller side can't commit anything, because it can't reach a majority. When the network heals, it falls in line with the other side.

## Why a majority

Two majorities of the same group always share a member. So a new leader's voters include someone who has seen every committed write, and two leaders can't both be elected in one term.

| Nodes | Majority | Failures survived |
| --- | --- | --- |
| 3 | 2 | 1 |
| 4 | 3 | 1 |
| 5 | 3 | 2 |

An even number costs more and survives no more.

## Locks need fencing

A process takes a lock, then freezes for a minute. The lock expires and someone else gets it. The first one wakes up and carries on, sure it still holds the lock.

Give each lock a number that only goes up, and have storage refuse any number lower than the highest it has seen. That's a **fencing token**.

> **Remember:** don't write this yourself. Use etcd, ZooKeeper or a database that has it built in. Keep it for small, vital facts, because every write waits for a majority.

```quiz
Q: A 5-node cluster splits into groups of 3 and 2. What happens?
- Both groups accept writes
* The group of 3 carries on and the group of 2 can't commit
- Everything stops
> Only 3 of 5 is a majority. That's how consensus prevents split brain.
```
