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

```sim two-regions
Select app-a to take it down, and see how many users notice.
```

## The physics

| Between | Round trip |
| --- | --- |
| Zones in one region | 1 to 2 ms |
| US east and west | 60 to 70 ms |
| US east and western Europe | 70 to 90 ms |
| Europe and Singapore | 150 to 180 ms |
| US east and Australia | About 200 ms |

A page that makes five calls in a row to another region has already lost a second. **Never let a user request cross regions more than once.** Either everything it needs is local, or it makes one trip that brings back everything.

## Getting users to a region

- **DNS by location or latency.** Simple, and slow to change because answers are cached.
- **Anycast.** One address everywhere. Moves within seconds.
- **At the edge.** A CDN decides per request, and can send Ana to her home region wherever she is.

## Reading locally, writing home

For the common "read local" shape, think through a save. A user in Sydney with a home region in Virginia waits 200 ms, which is fine. Then the page reloads from the *Sydney* replica, which hasn't received the change yet. So use one of these:

- Return the new state with the write, and show that.
- Remember the write's position, and have the replica wait until it has reached it.
- Read from the home region for a few seconds.

## Data by type

You don't have to choose once for everything.

| Data | Approach |
| --- | --- |
| Product catalogue | Written in one place, copied everywhere |
| User profile | Home region |
| Sessions | Kept in the region, signed so others can check |
| Basket | Merge |
| Unique usernames | One region, or worldwide consensus |
| Payments | Home region, strict |
| Analytics | Collected locally, combined later |

## Regions should be able to stand alone

If Europe's sign-in calls Virginia, then losing Virginia takes Europe down too. Look for hidden shared parts: identity, configuration, feature flags, the deployment system, the container registry. Test by *cutting the network* between regions, not only by stopping servers.

## Capacity

With two regions sharing the traffic, each must be able to carry all of it, so you pay for 200%. With three, each needs half: 150%. Three regions can be cheaper than two for the same safety, though harder to run.

## Failing over, with numbers

| Stage | Typical time |
| --- | --- |
| Notice and be sure | 1 to 5 minutes |
| Decide | 0 if automatic, 10 or more if people meet |
| Promote the database | 1 to 5 minutes |
| Move traffic | 1 to 10 minutes |

Moving *back* is harder. The old region must catch up on everything it missed first. Plan both directions.

## Data laws

Some data must stay in certain places, or follow rules when it leaves them. A home region per user gives you a clean answer. Remember the copies as well: backups, logs, analytics and the support tool. [Protecting data](/learn/data-protection) has more.

## The cost

Multi-region multiplies servers, storage and data transfer, and slows every change. Before starting, write down what an hour of a region being down would cost, and how often it really happens. For many products, one region with three zones, tested backups elsewhere and a [recovery plan](/learn/disaster-recovery) is the right answer.

## Each row in its own region

**Geo-partitioning** places rows by a column such as the customer's country. A German customer's data lives in Frankfurt, close to them and inside the EU. Most requests then stay in one region. The cost comes when you need data from several at once, so keep global reports on a separate copy.

```quiz
Q: European and American users both complain of slow page loads. Saving is rare. What's the best next step?
- Active-active writes
* A CDN and a read replica in each region
- A bigger primary
> Their problem is reading from far away. Local reads fix it without write conflicts.
Q: With three regions sharing traffic equally, how much must each handle to survive losing one?
- A third of the total
* Half of the total
- All of it
> The two that remain share everything, so each needs capacity for 50%. That makes 150% in all.
```
