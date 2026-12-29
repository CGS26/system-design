---
title: Availability and redundancy
summary: What the nines cost, how failures multiply, and how to find your single points of failure.
---
Availability is the share of time a system works. It's quoted in nines.

| Target | Down each year |
| --- | --- |
| 99% | 3.65 days |
| 99.9% | 8.8 hours |
| 99.99% | 53 minutes |
| 99.999% | 5.3 minutes |

Each extra nine costs far more than the last. At 99.99%, a person being woken up and logging in already spends most of the year's budget, so recovery has to be automatic.

## The arithmetic

**In series**, every part must work, so availabilities multiply. Ten services at 99.9% give 99.0%.

**In parallel**, only one must work. Two independent servers at 99% give 1 − 0.01 × 0.01 = 99.99%.

*Independent* is doing a lot of work in that sentence. Two servers in one rack share a power supply. Two copies of your code share the same bug.

## Single points of failure

A single point of failure is any part whose loss stops everything. Take each component down in turn below, and note which ones hurt.

```sim replication
Try the load balancer, then a replica, then the primary.
```

Losing the primary is survivable here because a replica is promoted. Losing the only load balancer isn't, which is why real ones run in pairs.

## Objectives and budgets

- An **SLI** is a measurement: the share of requests that succeed within 300 ms.
- An **SLO** is your target for it: 99.9% over 30 days.
- An **SLA** is a contract with a penalty, set looser than the SLO.

The gap between the SLO and 100% is the **error budget**. If there's budget left, ship faster. If it's spent, slow down and fix things.

```quiz
Q: Your service calls four others, each 99.95% available, and needs all of them. What's the best you can offer?
- 99.95%
* About 99.8%
- 99.99%
> 0.9995⁴ ≈ 0.998. To do better, make some dependencies optional, for example by falling back to a cached answer.
```
