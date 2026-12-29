---
title: Shipping safely
summary: Most outages follow a change. Make changes small, gradual and easy to reverse.
---
The best way to avoid outages is to make each release boring.

| Method | How it works | Trade |
| --- | --- | --- |
| Rolling | Replace servers a few at a time | Old and new run together |
| Blue-green | Start a full second copy, then switch | Instant rollback, double the servers |
| Canary | Send 1% to the new version, then 10%, then all | Slower. Catches problems early |

A canary needs an automatic judge. Compare its errors and latency with the old version, and roll back without waiting for a person.

## Deploy is not release

A **feature flag** puts new code on servers while it's switched off. You turn it on for staff, then 5% of users, then everyone. If it misbehaves, you flip a switch instead of redeploying. Remove old flags, or they turn into a maze.

## Changing the database

During any gradual release, old and new code run at the same time, so the database has to suit both. To rename `name` to `full_name`:

1. **Expand.** Add `full_name`. Nothing uses it yet.
2. **Write both.** New code writes to both columns.
3. **Copy.** Fill in old rows in small batches.
4. **Switch.** Read from `full_name`.
5. **Contract.** Once nothing uses `name`, drop it.

Each step is safe to stop at or reverse. Doing it in one go means an outage or lost data.

## Practise recovery

A backup you've never restored is a hope. Restore one regularly and time it. Two numbers describe your target:

- **RPO**: how much recent data you can afford to lose
- **RTO**: how long you can afford to be down

```quiz
Q: A release drops a column. Halfway through a rolling deploy, errors spike. Why?
* Servers still on the old version need that column
- Dropping columns is slow
- The load balancer lost track
> Old and new code overlap in every gradual release. Drop a column only after no running code uses it.
```
