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

## Caches are everywhere

A single request may pass through many layers, each hiding work from the next:

| Layer | Holds | Who controls it |
| --- | --- | --- |
| Browser | Files, sometimes data | Your HTTP headers |
| CDN | Files, public pages | Headers and purge calls |
| Gateway | Whole responses | You |
| App memory | Very hot items | You. One copy per server |
| Shared cache | Query results, sessions | You |
| Database memory | Recently used pages | The database |

When something looks out of date, ask which of the six is holding it.

## More on write patterns

**Read-through** is like cache-aside, but the cache itself loads from the database. The app only talks to the cache.

**Write-around** writes only to the database and lets the next read fill the cache. It suits data that's written often and read seldom.

**Refresh-ahead** renews popular items shortly *before* they expire, so no user ever waits. It wastes work if you guess wrong about what's popular.

```sim write-behind
Compare the writes reaching memory with those reaching the database.
```

## Keeping copies fresh

"There are only two hard things in computer science: cache invalidation and naming things." There are three tools for the first:

1. **Expiry.** Simple, and always worth having as a safety net. Data can be wrong until it runs out.
2. **Delete on write.** Quick, but you must find every key that the change affects.
3. **Versioned keys.** Include a version, as in `user:81:v7`. A change moves to v8 and the old one is simply never asked for again.

Even delete-on-write has a rare race. A reader misses and loads the old value. A writer updates the database and deletes the key. Then the slow reader stores the *old* value. The expiry time limits how long that lasts, which is why you keep one even when you also delete.

## Eviction in more depth

| Policy | Forgets | Weak spot |
| --- | --- | --- |
| **LRU** | The least recently used | One big scan wipes out everything useful |
| **LFU** | The least often used | Old favourites linger |
| **FIFO** | The oldest | Ignores popularity |
| **TTL only** | Whatever has expired | Can fill up |
| **W-TinyLFU** | Mixes recency and frequency | More complex |

LRU is a sensible default. If a nightly job reads every record and your hit ratio collapses each morning, you've met its weak spot.

## Sizing it

What matters is the **working set**: the items actually used in a period. Below that size, the hit ratio climbs quickly as you add memory. Above it, more memory does almost nothing. Plot hit ratio against size and stop at the bend.

The payoff is easy to work out. With a 1 ms cache and a 20 ms database:

- 90% hits: 0.9 × 1 + 0.1 × 21 = 3 ms on average
- 99% hits: 0.99 × 1 + 0.01 × 21 = 1.2 ms

## When not to cache

- The data changes as often as it's read.
- Every request is different, so nothing is asked for twice.
- A wrong answer is unacceptable, and checking costs as much as reading.
- The query is slow only because an index is missing. Fix that first.

A cache can also hide a problem until the day it's emptied. Test your system with a cold one.

The next lesson covers running a cache [across many machines](/learn/distributed-caching).

## Asking for what isn't there

Someone requests user 999999999, who doesn't exist. The cache has nothing, so the database is asked, every time. This is **cache penetration**, and attackers do it on purpose. Store "not found" for a short time, called **negative caching**, or check a [Bloom filter](/learn/probabilistic) first.

A **cache avalanche** is different: thousands of keys expire in the same second, or the whole cache restarts. Add a random amount to every expiry time, and warm a new cache before sending it traffic.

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
