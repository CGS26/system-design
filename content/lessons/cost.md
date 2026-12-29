---
title: Designing for cost
summary: Where cloud money goes, which decisions decide the bill, and how to spend less without breaking things.
---
Cost is a quality of a design, like latency. A system that works beautifully and loses money on every user has failed.

## Where it goes

| Item | Often surprises people because |
| --- | --- |
| **Compute** | Machines run at 15% |
| **Databases** | Copies in several zones multiply the price |
| **Data transfer** | Leaving the cloud costs, and so does crossing zones |
| **Storage** | Old backups and logs that nobody deletes |
| **Logs and metrics** | Can exceed the servers they watch |
| **Managed services** | Charged per request, so grows with success |
| **People** | Rarely counted, frequently the largest |

## Cost per something

A total tells you little. Divide it by what the business sells: cost per order, per active user, per thousand API calls.

> £42,000 a month ÷ 3 million orders = 1.4p an order

If that stays flat or falls as you grow, you're healthy. If it rises, something doesn't scale. It also makes decisions easy: a feature costing 5p an order, when you earn 20p, needs a good reason.

## An estimate you can do on paper

Take 10 million image views a day at 200 KB, from storage straight to users:

- 10M × 200 KB = 2 TB a day = 60 TB a month
- At, say, $0.09 a GB: **$5,400 a month**

With smaller images (60 KB) and a CDN at, say, $0.02 a GB: 18 TB × $0.02 = **$360**. Prices change, but the shape doesn't. Halving bytes halves that line, and design beats discounts.

Do this sum in each design. Requests, storage, transfer: three lines.

## The big levers

1. **Turn off what isn't used.** Test systems at night, forgotten disks, idle balancers. It's often 20 to 30% of the bill.
2. **Right size.** Look at real use over a month and go down a size.
3. **Commit** to one or three years for the steady part, at 30 to 60% off.
4. **Spot machines** for work that can be interrupted, at 60 to 90% off. Batch jobs, tests, stateless workers with spare copies.
5. **Scale with demand.** Traffic at 3 a.m. may be a tenth of the peak.
6. **Cache.** Cheap memory in place of costly database work.
7. **Tier storage.** Move old data to colder classes automatically.
8. **Send less.** Compress, resize, page.
9. **Keep fewer logs.** Sample the ordinary ones, keep errors.

## Architecture and money

| Choice | Effect |
| --- | --- |
| More zones | Safer, plus transfer between them |
| More regions | Roughly multiplies everything |
| Microservices | Each has minimum copies, balancers, logs |
| Serverless | Cheap when quiet, dear when [steady and busy](/learn/serverless) |
| Synchronous copies | More machines, slower writes |
| Real time instead of hourly | Often ten times the cost |

For each nine of availability and each cut in delay, ask who'd notice.

## Managed or run it yourself?

A managed database may cost £800 a month against £300 for the bare machine. If running it yourself takes an engineer two days a month, the managed one is cheaper. At a hundred times the size, that may reverse. Compare **total cost**, including the on-call phone.

Moving off the cloud saves real money for some companies with large, steady, simple loads. It needs people, hardware planning, and willingness to wait for machines.

## Making it visible

- **Tag everything** with a team and a service. What can't be attributed won't be fixed.
- Show each team its own bill each week.
- **Alert on sudden change**: 30% above last week. A runaway loop can spend a month's budget over a weekend.
- Set hard limits where providers allow it, especially on accounts for experiments.
- Put an estimate in every design document.

This practice is called **FinOps**. It works when engineers see the numbers, not only finance.

## Cheap mistakes that cost a lot

- A function that triggers itself
- Debug logging left on in production
- Traffic between zones for every cache read
- `SELECT *` on a warehouse that charges by data scanned
- Snapshots kept for ever
- Autoscaling without a maximum
- A NAT gateway carrying terabytes that could go through a private endpoint

## Don't overdo it

An engineer's week costs more than most small savings. Work on the top three lines and leave the rest. And never save by removing backups or the second copy of something vital. That isn't a saving, it's a loan.

> **Remember:** using fewer resources is also the main way to reduce a system's energy use. The cheap design and the green one are usually the same.

```quiz
Q: Your bill doubled this year and so did orders. Is that bad?
- Yes, costs must be cut
* Not by itself. Cost per order stayed the same
- You can't tell anything
> Watch the unit cost. Ideally it falls with scale, so flat is acceptable, and rising is a warning.
Q: Which workload suits spot machines?
- The primary database
* Video encoding from a queue
- The only copy of the sign-in service
> A job that's interrupted returns to the queue. The others can't disappear at two minutes' notice.
```
