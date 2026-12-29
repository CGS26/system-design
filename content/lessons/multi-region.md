---
title: Going multi-region
summary: Closer to users and able to survive losing a region, if you can settle where writes go.
---
There are two reasons to run in several regions: users far away are waiting too long, or losing one region would be unacceptable. Be clear about which one you have. They lead to different designs.

First, use what's cheaper. A CDN fixes distance for files. Several *zones* in one region survive the loss of a data centre, with only a millisecond or two between them.

## Three shapes

| Shape | Reads | Writes | Cost |
| --- | --- | --- | --- |
| **Standby** | One region | One region | A second copy, mostly idle |
| **Read local** | Nearest region | One home region | Replicas in each region |
| **Active-active** | Nearest region | Nearest region | You now handle conflicts |

Most products should stop at "read local". People read far more than they write and will accept a slower save.

## If everyone writes everywhere

Two regions can change the same record before hearing from each other. Your options:

- **Home region per user.** Ana's data lives in Europe and her writes go there. No conflicts, and this often helps with data residency laws too.
- **Mergeable data types** (CRDTs) for counters, sets and shared text, which combine in any order.
- **Consensus across regions.** Always right, and each write waits for a trip between regions.

## Failover

- Practise it. A standby nobody has used will not work on the day.
- Check the other region can take *all* the traffic, with its caches cold.
- Decide who gives the order. Failing over too eagerly causes its own outages.
- Asynchronous replication means losing the last few seconds. Get that agreed beforehand.

```quiz
Q: European and American users both complain of slow page loads. Saving is rare. What's the best next step?
- Active-active writes
* A CDN and a read replica in each region
- A bigger primary
> Their problem is reading from far away. Local reads fix it without write conflicts.
```
