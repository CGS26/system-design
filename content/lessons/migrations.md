---
title: Moving a live system
summary: Changing databases, splitting services and replacing old systems while people are using them.
---
Sooner or later you'll have to replace the engine during the flight. There's one method that works for almost any move, in small reversible steps.

## The six steps

Moving orders from an old database to a new one:

1. **Prepare.** Put all access behind one interface, so there's a single place to change.
2. **Write to both.** The old one is still the truth. Failures in the new one are logged, not shown to users.
3. **Copy the past.** Fill in old records in batches.
4. **Compare.** Read from both, return the old answer, and record differences. Fix them until there are none for a week.
5. **Switch reads.** 1%, 10%, 50%, 100%, with a flag to go back.
6. **Switch the truth.** Now the new one leads. Keep writing to the old one for a while, so you can still return. Then stop, and delete.

Every step but the last can be undone in seconds. That's the point of doing it slowly.

## Writing to both, correctly

Two writes from your code will drift apart, since one can fail. Better options:

- **Change data capture**: write to the old only, and stream its [log](/learn/event-streams) to the new. Nothing is missed, and it copies the past as well.
- **Outbox**: the change and a message in one transaction.
- **Double write plus repair**: accept drift and run a job that finds and fixes it.

Prefer the first when you can.

## Copying the past

Copying while new changes arrive is a race. An old row copied late can overwrite a newer change. So write only if what you hold is newer:

```sql
INSERT INTO orders_new (id, data, version) VALUES ($1, $2, $3)
ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, version = EXCLUDED.version
WHERE orders_new.version < EXCLUDED.version;
```

And the job should:

- Go in batches of a few thousand, in key order, and remember where it is
- Slow down when the database is busy, or replicas lag
- Be safe to run again from the start

Estimate the time. Two billion rows at 20,000 a second is 28 hours.

## Proving they match

- **Counts** per day or per customer
- **Checksums** over ranges
- **Shadow reads**: compare real answers for real requests. This is the strongest, because it tests the questions people really ask
- **Business totals**: does revenue agree to the cent?

Expect differences that aren't errors: rounding, time zones, sort order, empty against null. Write a rule for each. Never wave them through.

## Replacing an old application

Use the **strangler** pattern. Put a [proxy](/learn/proxies) in front, and send one route at a time to the new system.

- Choose a first piece that's *small but real*. You're testing the route, not the feature.
- Add an **anti-corruption layer** so that the old model doesn't shape the new.
- Let old and new share sign-in.
- Agree what won't be moved. Some features have no users left. Check before rebuilding them.

The **big rewrite** (stop, rebuild everything, switch on one day) nearly always runs late, because the old system keeps changing, and nobody remembers why it does half of what it does.

## Moving to the cloud

| Approach | Means |
| --- | --- |
| **Rehost** | Same thing on rented machines. Quick, few benefits |
| **Replatform** | Small changes, such as a managed database |
| **Refactor** | Redesign for the cloud. Slow, most benefit |
| **Replace** | Buy a product instead |
| **Retire** | Switch it off. Often a fifth of everything |
| **Retain** | Leave it where it is, on purpose |

Data has weight. 100 TB over a 1 Gb/s line takes over nine days at full speed, which is why providers will send you a box of disks.

## When a pause is allowed

Sometimes twenty minutes of downtime on a Sunday is cheaper than a month of engineering. Ask. If yes: rehearse with a full copy, time each step, set a moment when you'll *turn back*, and tell people early.

## People and planning

- One owner, with a visible measure: "72% of reads on the new system"
- Finish. Being 90% done means paying for two systems, for years
- Celebrate *deleting* the old one, not launching the new
- Freeze changes to the old format before the last stage

```quiz
Q: During the copy, a customer updates an order that's being copied. What prevents the old value winning?
- Copying faster
* Writing only if the incoming version is newer
- Locking the whole table
> The two writes can arrive in either order. Comparing versions makes the result the same.
Q: Why keep writing to the old database after switching?
- For backup
* So you can go back without losing new data
- To compare speed
> If it stopped receiving changes, returning would lose everything written since.
```
