---
title: Replication
summary: Copies keep you online and speed up reads. They also disagree for a moment.
---
Replication keeps the same data on several machines. You get survival when one dies, more read capacity, and copies near distant users.

## One leader, many followers

All writes go to the primary, which streams them to replicas. Reads can go anywhere.

```sim replication
Push the traffic up. Replicas absorb the reads, but every one of them repeats every write.
```

That last point matters. If writes alone fill a machine, replicas won't help, because each one has to apply all of them. That's when you need [sharding](/learn/sharding).

## When to say "saved"

| Mode | Waits for | If the primary dies |
| --- | --- | --- |
| Asynchronous | Nobody | The last moments may be lost |
| Synchronous | A replica | Nothing lost. Writes stop if that replica stops |
| Semi-synchronous | Any one of several | Nothing lost, and one slow replica is tolerated |

## Lag

Replicas are usually milliseconds behind, and sometimes minutes. Users notice in two ways.

- **"I saved it and it's gone."** Send people to the primary for a short time after they write.
- **"It was there and now it isn't."** Two reads hit replicas with different lag. Keep each user on one replica.

## Failover

When the primary dies, something must notice, choose a replica and redirect traffic. The danger is **split brain**: the old primary was only slow, wakes up, and now two machines accept writes. Safe systems use a [majority vote](/learn/consensus) and block the old one before promoting a new one.

> **Remember:** replication is not a backup. A mistaken `DELETE` is copied everywhere within milliseconds.

## Other shapes

**Multi-leader** accepts writes in several places and must settle conflicts. **Leaderless** systems write to several copies and read from several, which is the subject of [quorums](/learn/quorums).

## What is actually sent

| Method | Sends | Trade |
| --- | --- | --- |
| Statement | The SQL itself | Small. `now()` or `random()` gives different results |
| Physical log | Bytes changed on disk | Exact. Both sides need the same version |
| Logical (row) | "Row 7 now looks like this" | Works between versions, and feeds other systems |

Logical replication is what makes [change data capture](/learn/event-streams) and upgrades without downtime possible.

## Adding a replica

A new copy can't start from an empty log. Take a **snapshot** of the primary along with its log position, load it, then replay everything since. On a large database this takes hours, so don't leave it until you need one urgently.

## Dealing with lag in code

| Problem | Fix |
| --- | --- |
| I can't see my own change | Read from the primary for a few seconds after a write |
| Better version of the same | Remember the log position of the write, and use a replica that has reached it |
| Things appear and disappear | Keep each user on one replica |
| A reply appears before its question | Keep related rows on the same shard, or use causal reads |

Watch lag as a number, in seconds, and stop sending reads to a replica that falls too far behind.

## Failover, step by step

1. **Detect.** Several observers must agree the primary is gone. Too quick, and a brief hiccup causes a needless switch. Around 10 to 30 seconds is typical.
2. **Choose** the replica with the most recent data.
3. **Fence** the old primary so that it can't accept writes, by cutting its power or its network, or by refusing its old term number.
4. **Promote** the new one and point the others at it.
5. **Redirect** clients, through a proxy or a DNS change.
6. **Rebuild** the old primary as a replica. Any writes it had not sent are lost, or need merging by hand.

GitHub had a well-known incident in 2018: a 43-second network break led to a failover across the country, both sides had writes the other lacked, and putting it right took over 24 hours. Automatic failover between distant places deserves great care.

## Multi-leader

Useful when there are several regions, or devices that work offline. Each leader accepts writes and sends them to the others. The price is conflicts, covered in [resolving conflicts](/learn/conflict-resolution). Avoid it if you can send each user's writes to one home leader instead.

## Leaderless

The client, or a coordinator, writes to several copies at once. There's no failover, because there's no leader to lose. Freshness comes from [quorums](/learn/quorums).

## Which one?

| Need | Choose |
| --- | --- |
| Most applications | One leader, asynchronous replicas |
| No lost writes | One leader, at least one synchronous copy |
| Always accept writes | Leaderless |
| Offline or many regions writing | Multi-leader, with a merge plan |

## A chain of copies

In **chain replication**, the copies stand in a line. Writes enter at the head and pass along to the tail. Reads go to the tail, which has only writes that every copy holds, so reads are always up to date. Work is spread evenly, and throughput is high. The drawback is that one slow machine slows every write, and a separate service must repair the chain when a link fails.

```quiz
Q: Your database is at its limit with 90% writes. You add three replicas. What happens?
* Almost nothing improves
- Capacity goes up four times
- Writes get faster
> Every replica repeats every write. Replicas add read capacity only.
Q: Why must the old primary be fenced before a replica is promoted?
- To save power
* It may only be slow, and would otherwise keep accepting writes
- Replicas can't start otherwise
> Two primaries means two different histories. Block the old one first, then promote.
```
