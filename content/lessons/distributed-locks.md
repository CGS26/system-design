---
title: Locks and leases
summary: Making sure only one machine does something, and why a lock alone never quite manages it.
---
On one machine, a lock is simple. Across several, the holder may crash, freeze or be cut off while holding it.

## First, do you need one?

| You want | Better than a lock |
| --- | --- |
| No double booking | A unique constraint or an exclusion rule |
| Correct counts | `UPDATE … SET n = n - 1 WHERE n > 0` |
| No duplicate work | [Idempotent](/learn/idempotency) operations |
| One job per customer at a time | One partition of a queue per customer |
| No overwriting | A version number |

Each removes the problem instead of guarding it.

Then ask what the lock is *for*:

- **Efficiency**: avoiding double work. If it fails now and then, you waste some effort. A simple lock is fine.
- **Correctness**: if two run at once, data is damaged. You need everything on this page.

## Leases

A lock held by a crashed machine would be held for ever. So give it an end: a **lease** is a lock that expires unless renewed.

- Too short, and a small delay loses it.
- Too long, and everyone waits after a crash.
- Typically 10 to 30 seconds, renewed every third of that.

## A simple Redis lock

```text
SET lock:report-7  <random token>  NX  PX 30000
```

`NX` sets it only if it's absent, and `PX` adds the expiry. To release, delete it *only if the token is still yours*, in one atomic script:

```lua
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
end
return 0
```

Without that check, a slow holder may delete a lock that now belongs to somebody else.

This is good for efficiency. It isn't enough for correctness: copying to Redis replicas is asynchronous, so a failover can forget the lock and give it to a second client.

## The pause problem

```text
Worker 1: gets lease ── frozen for 40 s ──────────── wakes, writes ✗
Worker 2:                  lease expired, gets it ── writes ✓
```

Worker 1 believes it still holds the lease. It might have been garbage collection, a paused virtual machine or a slow network. Checking the time just before writing doesn't help, because the pause can come *between the check and the write*.

## Fencing

The lock service hands out a number that rises each time: 33 to worker 1, 34 to worker 2. Every write carries it. The storage remembers the highest it has seen and refuses anything lower.

```sql
UPDATE reports SET body = $1, fence = $2
WHERE id = 7 AND fence <= $2;
```

Worker 1 arrives with 33 after 34 has written, and is refused. **Safety comes from the storage, not from the lock.** If what you're protecting can't check a number, no lock can protect it fully.

## Using a consensus store

For correctness, use etcd, ZooKeeper or Consul:

- They survive failures without forgetting, because a majority must agree.
- ZooKeeper's **ephemeral** nodes disappear when the client's session ends.
- They give you rising numbers to use for fencing.

**Avoid the crowd.** If 500 clients wait for one lock and all wake when it's released, 499 are disappointed. Have each wait only for the one just ahead of it in the queue.

What about **Redlock**, which takes the lock on most of five separate Redis servers? It has been argued over at length. It depends on clocks and pauses behaving, and gives no fencing number. If correctness matters, use a store built for this.

## Database locks

You may already have what you need:

- `SELECT … FOR UPDATE` locks rows until the transaction ends.
- `FOR UPDATE SKIP LOCKED` lets many workers take different jobs from one table.
- **Advisory locks** in PostgreSQL lock a number you choose, and are released when the connection closes.

One database everyone already uses is a perfectly good place for a lock.

## Good habits

- Lock the smallest thing: one order, not all orders.
- Do slow work *before* taking it.
- Limit how long you'll wait to get it.
- Record who holds it and since when. You'll want to know.
- Measure how long people wait. Rising waits mean it's becoming a bottleneck.

```quiz
Q: Why isn't an expiring lock enough to protect a file from two writers?
- Expiry is inaccurate
* A paused holder can wake after its lease ended and still write
- Locks are slow
> The holder can't know it lost the lease. Only the storage can refuse it, using a fencing number.
Q: Forty workers take jobs from a PostgreSQL table. What stops two from taking the same one?
- A lock on the whole table
* SELECT … FOR UPDATE SKIP LOCKED
- Random choice
> Each worker locks its row, and the others skip locked rows without waiting.
```
