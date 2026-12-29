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

```quiz
Q: Your database is at its limit with 90% writes. You add three replicas. What happens?
* Almost nothing improves
- Capacity goes up four times
- Writes get faster
> Every replica repeats every write. Replicas add read capacity only.
```
