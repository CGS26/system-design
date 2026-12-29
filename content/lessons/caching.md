---
title: Caching
summary: The biggest speed-up you can buy, and the three ways it goes wrong.
---
A cache keeps answers close by so you don't have to work them out again. Memory is about a thousand times faster than an SSD, and a small share of items gets most of the requests, so a small cache goes a long way.

```sim cache-aside
Take the cache down and watch the database. Then bring it back: it starts empty.
```

At a 90% hit ratio the database sees a tenth of the reads. At 99% it sees a hundredth. Going from 90 to 99 sounds small and cuts the load ten times.

## Where to put writes

| Pattern | How it works | Trade |
| --- | --- | --- |
| Cache-aside | App checks the cache, then the database, then fills the cache | Simple. First read is slow |
| Write-through | Writes go to the cache and the database together | Fresh cache, slower writes |
| Write-behind | Writes go to the cache and reach the database later | Fast. Can lose data |

Cache-aside is the usual choice:

```js
async function getUser(id) {
  const hit = await cache.get(`user:${id}`);
  if (hit) return hit;
  const user = await db.users.find(id);
  await cache.set(`user:${id}`, user, { ttl: 300 + Math.random() * 60 });
  return user;
}
```

On a write, update the database and then *delete* the key. Updating the key instead lets two writers race and leave the wrong value behind.

## Three ways it goes wrong

**Stampede.** A popular key expires and a thousand requests rebuild it at once. Let one rebuild while the rest wait, and randomise expiry times, as above.

**Penetration.** Requests for things that don't exist always miss. Cache the "not found" briefly, or check a Bloom filter first.

**Avalanche.** The cache dies and the database gets everything. Run more than one cache node, and know whether your database can survive without them.

## What to forget

When the cache is full, something has to go. The right choice depends on your traffic.

```lab cache-eviction
```

> **Remember:** a cache holds copies. Decide how old an answer may be before you choose anything else.

```quiz
Q: The hit ratio drops from 98% to 96%. How does database load change?
- It rises by 2%
* It doubles
- It hardly moves
> Misses go from 2% to 4% of reads. The database only sees misses, so its load doubles.
Q: A price must never be shown out of date at checkout. What do you do?
- Use a one-second expiry
* Read the price from the database at checkout, and cache it on browsing pages only
- Cache it with write-behind
> Caching is a decision for each read, not for each field. Pay for freshness only where it matters.
```
