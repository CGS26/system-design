---
title: Consistent hashing
summary: Add a server and move a slice of the data, not most of it.
---
The obvious way to spread keys over N servers is `hash(key) % N`. It works well until N changes. Go from 4 servers to 5 and about 80% of keys belong somewhere new. If those are caches, you've just emptied most of them.

## The ring

Picture the hash values as a circle. Put each server at a point on it. A key belongs to the first server you meet going clockwise.

When a server joins, it takes over only the stretch just before it. Everything else stays where it was. On average, only 1/N of the keys move.

```lab consistent-hashing
```

## Virtual nodes

With one point per server, some stretches are far longer than others by luck. Give each server a hundred points and the luck averages out. It has two more benefits:

- When a server dies, its load is spread over all the others instead of landing on one neighbour.
- A machine twice as big can have twice as many points.

## In use

Cassandra and DynamoDB place data this way, and many cache clients use it to choose a node. Redis Cluster does something simpler: 16,384 fixed slots, assigned to servers by a table. Moving a slot is an explicit step, which operators often prefer.

For copies, keep walking clockwise and use the next two *different* machines.

## The arithmetic of moving

With `hash % N`, a key stays only if both remainders match. Going from N to N+1 servers moves about N/(N+1) of the keys: 80% for 4 to 5, and 99% for 99 to 100. With a ring it's 1/(N+1): 20% and 1%.

## A ring in code

```js
class Ring {
  constructor(servers, points = 100) {
    this.ring = servers
      .flatMap((s) => Array.from({ length: points }, (_, i) => [hash(`${s}#${i}`), s]))
      .sort((a, b) => a[0] - b[0]);
  }
  find(key) {
    const h = hash(key);
    // Binary search for the first point at or after h, wrapping round at the end.
    let lo = 0, hi = this.ring.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.ring[mid][0] < h) lo = mid + 1; else hi = mid;
    }
    return this.ring[lo % this.ring.length][1];
  }
}
```

That's a complete implementation. Ten servers with 100 points each make 1,000 entries, and a lookup takes about 10 comparisons. Use a hash that is fast and well spread, such as MurmurHash or xxHash. It needn't be cryptographic.

## How many virtual nodes?

More points give a more even spread and a bigger table. As a rough guide, the spread between servers is about 1 ÷ √points: around 10% with 100 points, and 3% with 1,000. A hundred to a few hundred is usual.

## Alternatives

**Rendezvous hashing.** For each key, score every server with `hash(key + server)` and pick the highest. No ring and no table, and removing a server moves only its own keys. It checks every server, which is fine up to a few hundred. It's often the simplest correct choice.

**Jump hash.** A few lines of arithmetic, no memory and a near-perfect spread. But servers must be numbered 0 to N−1, and you can only add or remove at the end. Good for shards, poor for caches that come and go.

**Maglev.** Precomputes a lookup table so each choice is one memory read. Built for load balancers handling millions of packets a second.

**Fixed slots.** Hash into, say, 16,384 slots and keep a table of slot to server. It's the easiest to reason about and to move by hand.

| | Memory | Lookup | Remove any server |
| --- | --- | --- | --- |
| Ring | Points | O(log n) | Yes |
| Rendezvous | None | O(n) | Yes |
| Jump | None | O(log n) | Only the last |
| Slots | Small table | O(1) | Yes, by reassigning |

## Hot keys are still hot

Consistent hashing spreads *keys* evenly, not *traffic*. If one key gets half the requests, one server gets half the load. **Bounded loads** helps: when a server is above, say, 125% of the average, pass the request to the next one on the ring.

## Everyone must agree

If two clients have different lists of servers, they send the same key to different places. For a cache that's a few extra misses. For a database it's lost data. So the list has to come from [one agreed source](/learn/membership), and data must be copied to its new owner *before* the change takes effect.

```quiz
Q: A ring of 10 cache servers loses one. Roughly what share of requests now miss?
- 90%
* 10%
- 0%
> Only the keys the lost server held are affected. The other nine still have everything they had.
Q: Which method needs no stored ring or table and handles any server leaving?
- hash % N
* Rendezvous hashing
- Jump hash
> Each key picks its highest-scoring server. If that one leaves, the second-highest takes over and other keys don't move.
```
