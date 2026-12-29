---
title: Running a cache at scale
summary: Redis and friends across many machines, hot keys, persistence and the failures that take sites down.
---
One cache node is easy. The questions start when it's too small, too busy, or gone.

## Local, shared, or both

| | In each server | Shared (Redis, Memcached) |
| --- | --- | --- |
| Speed | Under a microsecond | About 0.5 ms |
| Agreement | Each server differs | Everyone sees the same |
| Size | Limited, repeated per server | Large |
| After a deploy | Empty | Still warm |

Using both works well: a small local cache that lasts a few seconds in front of a shared one. It takes the sting out of very hot items, at the price of a few seconds of disagreement.

## Redis or Memcached?

**Memcached** stores blobs, uses many cores, and does nothing else. **Redis** has data structures and more features:

| Structure | Use |
| --- | --- |
| String, with atomic increment | Counters, locks, [rate limits](/learn/rate-limiting) |
| Hash | An object's fields |
| List | A simple queue, latest items |
| Set | Tags, who's online |
| Sorted set | [Leaderboards](/cases/leaderboard), delayed jobs |
| Stream | A small event log |
| HyperLogLog | [Counting unique visitors](/learn/probabilistic) |

Redis runs commands one at a time on a single thread. So each command is atomic, and one slow command (`KEYS *`, or fetching a set with a million members) blocks everybody.

## Growing across machines

- **Client-side**: clients pick a node with [consistent hashing](/learn/consistent-hashing). Nothing extra to run.
- **Proxy**: clients talk to a proxy that knows the layout.
- **Cluster**: nodes share the layout between themselves. Redis Cluster has 16,384 slots, and a node tells a client "that slot lives over there".

Operations on several keys work only if those keys are on one node. Redis Cluster lets you force this with a **hash tag**: `{user:81}:profile` and `{user:81}:cart` go together.

## Copies and persistence

Replicas let another node take over. Copying is asynchronous, so the last writes can disappear in a failover. That's fine for a cache, and **not** fine if you've begun using it as a database.

Redis can save to disk in two ways: **snapshots** every few minutes, or an **append-only file** of every write. Mostly this means a restarted node doesn't begin empty.

## Hot keys

A celebrity's profile is one key on one node. Adding nodes doesn't help.

1. **Local cache** for a second or two. 100 servers then make 100 requests a second at most, whatever the traffic.
2. **Copies of the key**: `profile:9:a` to `profile:9:h`, chosen at random when reading.
3. **Joining requests**: if 500 identical requests are waiting in one server, send one and share the answer. This is called **single flight**.

Find them before they find you. Sample traffic and list the busiest keys.

## Big keys

A 50 MB value takes noticeable time to send, and everyone else on that node waits. Break it up, compress it, or store it elsewhere. Aim for values under about 100 KB.

## Stopping a stampede

```js
async function get(key, load, ttl) {
  const hit = await cache.get(key);
  if (hit && hit.softExpiry > Date.now()) return hit.value;
  const mine = await cache.set(`lock:${key}`, 1, { onlyIfAbsent: true, ttl: 10 });
  if (hit && !mine) return hit.value;          // someone else is refreshing: serve the old one
  if (!mine) { await sleep(50); return get(key, load, ttl); }
  const value = await load();
  await cache.set(key, { value, softExpiry: Date.now() + ttl }, { ttl: ttl * 2 });
  return value;
}
```

There are two expiry times. After the soft one, a single caller refreshes while the rest use the old value. A cleverer variation lets each request refresh slightly *early* at random, with the chance rising as expiry nears, so no lock is needed.

```lab cache-stampede
```

## If the whole cache disappears

```sim cache-aside
Take the cache down with traffic high. Can the database cope alone?
```

If your hit ratio is 95%, losing the cache means 20 times the database load. Prepare:

- Several nodes, so losing one costs a fraction.
- A limit on database requests in progress, so it stays alive and some users are served.
- **Warming**: load the most popular items before sending traffic to a new cache.
- Rehearse it. A site that can't start with a cold cache can't recover from a full outage.

## Keeping several regions in step

Give each region its own cache, filled from its own replica. When data changes, send the *delete* to all regions. The change must reach a region's database before the delete reaches its cache, or a reader will refill it with the old value. Sending deletes from the database's change log, after they've been applied locally, gets the order right.

## What to watch

Hit ratio, evictions per second, memory used, slowest commands, busiest keys, and connections. Evictions rising along with misses means it's too small.

```quiz
Q: One product page gets 40% of all cache traffic and its node is overloaded. What helps?
- More cache nodes
* A short-lived copy in each app server
- A longer expiry
> A single key lives on a single node, so extra nodes stay idle. Local copies absorb repeated reads.
```
