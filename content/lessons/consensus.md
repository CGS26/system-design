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

## Following one write

1. A client sends `x = 5` to the leader.
2. The leader appends it to its own log, not yet committed.
3. It sends the entry to all followers.
4. Each follower writes it to disk and confirms.
5. Once a majority has it, the leader marks it **committed**, applies it and replies.
6. Followers learn that it's committed with the next message.

Each machine applies the same log in the same order, so all reach the same state. This idea is called a **replicated state machine**, and it's how a database, a lock service or a queue is built on top.

## What if the leader dies halfway?

| When it died | Result |
| --- | --- |
| Before sending to anyone | The write is lost. The client got no reply and retries |
| After reaching a minority | May survive or be overwritten. The client still got no reply |
| After reaching a majority | Safe. Any new leader must have it |

Safety comes from the voting rule: a node refuses to vote for a candidate whose log is behind its own. So anyone who wins a majority has every committed entry.

In the first two rows, the client retries without knowing what happened. That's why requests need [idempotency keys](/learn/idempotency) even with perfect consensus.

## Reading safely

A leader that was cut off may not know it has been replaced, and could give an old answer. Choices:

- **Confirm first**: check with a majority before each read. Correct, one round trip.
- **Leader lease**: the majority promises not to elect anyone for a few seconds. Reads are local and fast, but rely on clocks running at nearly the same speed.
- **Read from followers**: fast, possibly old.

## The impossibility result

**FLP** proves that if messages can take any amount of time, no algorithm can *guarantee* agreement when even one machine may fail. You can't tell a dead machine from a slow one. Real systems get round it with timeouts: they are always *safe*, and make *progress* whenever the network behaves reasonably. Random election timeouts are there to break ties.

## Paxos, Raft and others

| Algorithm | Where | Notes |
| --- | --- | --- |
| **Paxos** | Spanner, Chubby | The original. Hard to follow |
| **Raft** | etcd, Consul, CockroachDB | Designed to be understood |
| **ZAB** | ZooKeeper | Similar in shape to Raft |
| **Byzantine (PBFT)** | Some blockchains | Survives members that *lie*. Needs 3f + 1 nodes to survive f |

Ordinary systems assume machines crash but don't lie. That's reasonable inside one company.

## Running it well

- Use **3 nodes** for most things, and **5** if you must survive a failure during maintenance. More is slower.
- Put them in different zones. With only two zones, losing the larger half stops you, so use three.
- Fast disks matter, because every write is forced to disk.
- Keep the data small. It's for decisions, not storage.
- To grow beyond one leader's capacity, run many groups, each owning a slice of the data. This is **multi-Raft**, used by CockroachDB and TiKV.

## What it's used for

Electing a leader, holding [locks](/learn/distributed-locks), storing cluster configuration, listing which servers are alive, and ordering the log of a strongly consistent database.

## What the log is for

Give several machines the same starting state and the same commands in the same order, and they end up identical. This is **state machine replication**. Raft and Paxos agree on the order of the log, and everything above it, whether a key-value store or a lock service, is an ordinary program that applies the log line by line. The program must be predictable: no random numbers and no reading the clock.

```quiz
Q: A 5-node cluster splits into groups of 3 and 2. What happens?
- Both groups accept writes
* The group of 3 carries on and the group of 2 can't commit
- Everything stops
> Only 3 of 5 is a majority. That's how consensus prevents split brain.
Q: Your cluster of 3 nodes sits in two data centres, 2 and 1. The centre with 2 is lost. What happens?
* The remaining node can't form a majority, so writes stop
- The remaining node takes over
- Nothing changes
> One of three isn't a majority. To survive losing any one site you need three sites.
```
