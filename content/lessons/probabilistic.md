---
title: Clever approximations
summary: Structures that answer "have I seen this?" or "how many?" using a tiny fraction of the memory.
---
Exact answers can be very expensive. Counting a billion different visitors exactly means remembering a billion IDs. If "within 1%" is good enough, 12 KB will do.

## Bloom filter: have I seen this?

A row of bits, all 0. To add an item, hash it several ways and set those bits. To check, look at the same bits.

- Any bit is 0: **definitely not** in the set.
- All are 1: **probably** in the set.

```lab bloom-filter
```

About 10 bits per item gives 1% false alarms, however long the items are. Each further 5 bits or so divides that by ten.

**Uses:** skipping files in an [LSM tree](/learn/storage-engines), avoiding lookups for names that don't exist, skipping pages a [crawler](/cases/web-crawler) has seen.

**Limits:** you can't remove items, since bits are shared, and you must choose the size in advance. A **counting** Bloom filter allows removal at four times the space. A **cuckoo filter** allows removal and is often smaller.

Always ask which mistake hurts. A false "yes" must be harmless, such as one wasted disk read.

## HyperLogLog: how many different?

Toss a coin until you get heads. If someone's longest run of tails was 10, they probably tossed about a thousand times. **HyperLogLog** hashes each item and notes the longest run of leading zeros, over many groups to reduce luck.

With 12 KB it counts billions of distinct items to within about 1%. Better still, two can be **merged**: combine Monday's and Tuesday's to get the number of different visitors over both days. You can't do that by adding two ordinary counts, because some people came twice.

In Redis: `PFADD visitors:monday u_81`, `PFCOUNT visitors:monday visitors:tuesday`.

```lab counting-uniques
```

## Count-min sketch: how often?

A small grid of counters. Each item adds one to one cell in each row, chosen by hashing. To read, take the *smallest* of its cells, because collisions can only make a count too high.

It finds **heavy hitters**: the busiest keys, trending topics, the address sending the most traffic. Rare items may be overestimated, and you seldom care about those. Pair it with a small list of the current top 100.

## t-digest: percentiles

An exact p99 needs every value, sorted. A **t-digest** keeps clusters of values, small ones at the extremes, where precision matters, and large ones in the middle. It uses a few kilobytes, and digests from many servers can be merged. **HDR histograms** are an alternative with fixed buckets.

## Reservoir sampling: a fair sample

You want 1,000 random events from a stream and don't know how long it is. Keep the first 1,000. For the *n*th after that, keep it with probability 1,000 ÷ *n*, replacing a random one. At every moment you hold a fair sample of everything so far.

## MinHash and SimHash: how similar?

- **MinHash** estimates how much two sets overlap from short signatures. Good for near-duplicate documents and "people who bought similar things".
- **SimHash** gives similar documents similar fingerprints. Compare them by counting different bits.

With **locality-sensitive hashing**, similar items land in the same bucket, so you compare only within buckets and not every pair.

## Skip lists

Not approximate, but random. A **skip list** is a linked list with express lanes: each item is promoted to the next lane with a coin toss. Searching takes about log₂ n steps, like a balanced tree, with much simpler code. Redis sorted sets and many memtables use one.

## Summary

| Question | Structure | Memory | Error |
| --- | --- | --- | --- |
| Seen before? | Bloom filter | 10 bits an item | 1% false yes, never a false no |
| How many different? | HyperLogLog | 12 KB | About 1% |
| How often? | Count-min sketch | KB to MB | Only too high |
| Which percentile? | t-digest | A few KB | Smallest at the extremes |
| A fair sample? | Reservoir | Sample size | Sampling error |
| How similar? | MinHash, SimHash | Bytes an item | Depends on size |

## When not to

Don't use them for billing, votes, stock or security decisions. And if your set has 100,000 items, a normal set takes a few megabytes. Use that.

## The most popular ten

Finding the **top K** items in a stream, such as the ten most played songs this hour, needs a count for every item if done exactly. In place of that, keep approximate counts in a count-min sketch, and a small sorted list of the current leaders. When an item's count passes the lowest in the list, it goes in. Popular items are counted accurately. Mistakes happen near the bottom, where they matter least.

```quiz
Q: You use a Bloom filter of taken usernames. It says "probably taken". What do you do?
- Refuse the name
* Check the database, since it could be a false alarm
- Accept the name
> "Not taken" is certain and saves a lookup. "Probably taken" needs checking. Most sign-ups get a quick answer.
Q: Monday had 1 million different visitors and Tuesday 1 million. How many over both days?
- 2 million
* Anywhere from 1 to 2 million. Merge the HyperLogLogs to find out
- 1 million
> People who came on both days would be counted twice. Merging counts them once.
```
