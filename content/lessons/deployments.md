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

This is the **expand and contract** pattern. Each step is safe to stop at or reverse. Doing it in one go means an outage or lost data.

## Practise recovery

A backup you've never restored is a hope. Restore one regularly and time it. Two numbers describe your target:

- **RPO**: how much recent data you can afford to lose
- **RTO**: how long you can afford to be down

## The pipeline

Every change should take the same path, without exceptions for people in a hurry:

1. **Build once.** The same package goes to every environment. Rebuilding for production means testing one thing and shipping another.
2. **Test**, fastest first.
3. **Deploy to staging** and run a few end-to-end checks.
4. **Canary** in production.
5. **Roll out in waves**, region by region, with time between to notice trouble.

**Continuous delivery** means that every change *could* be released at any time. **Continuous deployment** means that it *is*. Small, frequent changes are safer: when something breaks, there are twenty lines to look at instead of twenty thousand.

## Judging a canary

Compare the canary with servers on the **old version started at the same time**, not with the whole fleet. Freshly started servers are slower for reasons that have nothing to do with your change.

Watch error rate, p99, memory growth and one business number. Send enough traffic for the result to mean something: 1% of 100 requests a second is one a second, which tells you nothing for a long time.

Some bugs, such as memory leaks, take hours. Let the last step before "everyone" run overnight.

## Rolling back, or forward

Rolling back is the default, and it has to be *one button*. It's only safe if the old version can read whatever the new one wrote. So a release that changes stored data should come in two parts:

1. A version that can **read** both the old and new forms.
2. A later one that begins to **write** the new form.

## Kinds of flag

| Flag | Lives for | Example |
| --- | --- | --- |
| Release | Days | Turn on the new checkout |
| Experiment | Weeks | A/B test |
| Operations | Forever | Switch off recommendations under load |
| Permission | Forever | Paid features |

Give every release flag an owner and a removal date. Test with flags both on and off. And remember that a flag change *is* a change, so roll it out gradually too. Many large outages were a configuration change sent everywhere at once.

## Changing large tables

On a table of 500 million rows, an innocent `ALTER TABLE` can lock everything for an hour. So:

- Know which changes are instant in your database and which rewrite the table.
- Set a short **lock timeout**, so a blocked change gives up instead of holding up every query behind it.
- Fill in data in batches of a few thousand rows, pausing between them.
- Build indexes concurrently.
- Add a constraint as "not yet checked" first, then check it separately.

[Migrations](/learn/migrations) covers moving whole systems.

## Dark launches and shadow traffic

Before real users see a new service, send it a *copy* of real requests and throw the answers away, or compare them with the old ones. You learn how it behaves under real load with no risk. Make sure the copy has no side effects, or you'll charge everybody twice.

## Describe it in code

Keep servers, networks and permissions in files, using a tool such as Terraform. Changes get reviewed, history is kept, and a lost environment can be rebuilt. Changing things by hand in a web console leads to environments that nobody can explain or recreate.

```quiz
Q: A release drops a column. Halfway through a rolling deploy, errors spike. Why?
* Servers still on the old version need that column
- Dropping columns is slow
- The load balancer lost track
> Old and new code overlap in every gradual release. Drop a column only after no running code uses it.
Q: Version 2 writes orders in a new format that version 1 can't read. You need to roll back. What now?
- Roll back anyway
* You're stuck. The reading side should have shipped first, in an earlier release
- Delete the new orders
> Ship "can read both" before "writes the new one". Then either version works with all the data.
```
