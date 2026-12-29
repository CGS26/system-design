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

## Measuring it honestly

There are two common definitions.

- **By time**: minutes up ÷ total minutes. Easy to explain, and misleading if you break only at busy moments.
- **By requests**: good requests ÷ all requests. Closer to what users feel.

Decide what "good" means. A correct answer after 30 seconds isn't good. Neither is a `200 OK` with an empty page.

## Failures and repairs

Availability depends on two numbers: how long between failures (**MTBF**) and how long to recover (**MTTR**).

> Availability = MTBF ÷ (MTBF + MTTR)

Failing once a month and taking an hour to recover gives 99.86%. Recovering in 5 minutes gives 99.99%. Preventing every failure is impossible. Recovering twelve times faster is an engineering project. **Faster recovery is usually the cheaper route.**

Recovery has stages: notice, understand, act, confirm. For most teams, noticing and understanding take longer than the fix.

## Kinds of redundancy

| Arrangement | How it works | Trade |
| --- | --- | --- |
| **Active-active** | All copies serve traffic | No waiting on failure. State must be shared |
| **Active-passive, hot** | A spare runs and stays up to date | Switch in seconds. You pay for an idle machine |
| **Warm** | A spare runs, smaller or slightly behind | Minutes |
| **Cold** | Start from a backup | Hours. Cheapest |

**N+1** means one more than you need. **N+2** lets you survive a failure while another machine is being upgraded. Note what active-active implies: two servers each at 70% can't survive losing one, since the other would need 140%.

## Failure domains

A failure domain is everything that dies together. From small to large: a process, a machine, a rack, a zone, a region, a provider. Copies protect you only when they're in *different* domains.

The ones people forget aren't physical. The same bad release, the same expired certificate, the same configuration service and the same DNS provider can each take down every region at once.

## Cells

Instead of one large system, run many small complete copies, called **cells**, each serving a slice of customers. A bad deployment or a poisonous request then hurts one slice, not everybody. This limits the **blast radius**. It costs some efficiency, plus a thin router that must be extremely simple, because it's the one thing all cells share.

## Depending on others

You can't be more available than what you strictly need. So sort your dependencies:

- **Hard**: no answer without it. Keep these few and very reliable.
- **Soft**: the page is worse without it. Use a timeout and a fallback.

Turning hard dependencies into soft ones is often the best availability work there is, and it needs no new servers.

## How many nines?

Ask what an hour of downtime costs, then what the next nine costs. An internal report can live with 99%. A payment system may need 99.99%. Your users' own connection is rarely better than 99.9%, so beyond a point nobody can tell.

```quiz
Q: Your service calls four others, each 99.95% available, and needs all of them. What's the best you can offer?
- 99.95%
* About 99.8%
- 99.99%
> 0.9995⁴ ≈ 0.998. To do better, make some dependencies optional, for example by falling back to a cached answer.
Q: Two active servers each run at 80%. One fails. What happens?
- Nothing, that's why there are two
* The other needs 160% and fails too
- It slows down slightly
> Redundancy needs spare capacity. With two servers, each must stay below 50%.
```
