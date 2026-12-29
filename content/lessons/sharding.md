---
title: Sharding
summary: Split the data when one machine can't take the writes. Choose the key as if you can't change it.
---
Sharding splits rows across machines, each holding a different part. It's the main way to scale writes and storage, and the most expensive to live with. Try indexes, caching, replicas and a bigger machine first.

```sim sharding
Take one shard down. A third of the data is gone, and the other two carry on.
```

## Choosing the key

The shard key decides where each row lives. A good one has:

1. **Many values.** Splitting by country gives you one huge shard and two hundred tiny ones.
2. **Even traffic.** Splitting by date sends all of today's writes to one shard.
3. **A place in every query.** A query without the key has to ask every shard.

For most consumer apps, `user_id` is right. For business software, `company_id`. For chat, `chat_id`.

```lab shard-keys
```

## How rows are assigned

| Method | Good | Bad |
| --- | --- | --- |
| Range (**range partitioning**) | Range queries stay on one shard | Hot spots at the end |
| Hash (**hash partitioning**) | Even spread | Range queries touch every shard |
| Lookup table (**directory-based**) | Total control | Another service to run |

With hashing, use [consistent hashing](/learn/consistent-hashing) or a fixed large number of small partitions, so that adding machines moves little data.

## What you give up

- Joins across shards
- Transactions across shards, unless you accept [much more work](/learn/distributed-transactions)
- Unique constraints on anything but the shard key
- Automatic IDs that simply count up

## The celebrity problem

One account with 100 million followers can melt its shard. Hashing doesn't help, because all that traffic has the same key. Cache it, or split that one key into `user:42:0` to `user:42:9` and combine on read.

## First, partition within one machine

Databases can split a big table into **partitions** on the same server, often by month. Queries for March read only March, and deleting old data is instant: drop the partition. This isn't sharding, and for time-ordered data it's often enough.

**Vertical** splitting moves columns or whole tables elsewhere, such as large descriptions apart from prices. **Horizontal** splitting, which is sharding, moves rows.

## Who finds the right shard?

| Where | How | Notes |
| --- | --- | --- |
| In the app | A library works it out | No extra hop. All apps must agree |
| A proxy | The app talks to one address | Clean. Another thing to run. Vitess works like this |
| The database | Any node forwards the request | Simplest to use. Cassandra, CockroachDB |

Whichever you choose, the map of which shard holds what must be kept in one reliable place, such as a small [consensus](/learn/consensus) store, and cached by everyone else.

## Many logical shards, few machines

Create, say, 1,024 **logical** shards from day one and place them on 4 machines. To grow, move whole logical shards to new machines. Rows never change their logical shard, so the hash never changes. This is the most useful trick in this lesson.

## Moving a shard without downtime

1. Copy a snapshot to the new machine.
2. Stream changes until it has nearly caught up.
3. Pause writes for that shard for a moment, let the last changes through, and switch the map.
4. Keep the old copy for a while, then delete it.

Compare row counts and checksums before step 4.

## Queries that cross shards

**Scatter-gather** asks every shard and merges the answers. It works, but the slowest shard sets the speed, and with 100 shards you meet a slow one nearly every time.

If you need to look things up another way, build a **secondary index**:

- **Local**: each shard indexes its own rows. Quick to write. A read asks every shard.
- **Global**: the index is sharded by the *indexed* value. A read asks one shard. A write touches two, usually with a short delay.

A small table that everyone joins to, such as countries or currencies, can simply be copied to every shard.

## IDs without a counter

Use IDs that need no coordination, such as [UUID v7 or Snowflake](/learn/time-and-order). You can also put the shard number inside the ID, so `order_id` alone tells you where to look.

## Tenants of unequal size

With `company_id` as the key, one giant customer may fill a shard. Use a lookup table for the largest few, giving them their own shard, and hash everyone else. Or use a compound key, `(company_id, user_id)`, which spreads a large company over several shards.

## Signs that you need it

- Writes near the limit of the largest practical machine
- Data so big that a backup or an index build takes longer than you can accept
- One team's load harming everyone, and nothing smaller has helped

If it's only reads, use caches and replicas. If it's only size, archive old data first.

```quiz
Q: Orders are sharded by order_id. The most common page is "my orders". What's wrong?
- Nothing, hashes spread evenly
* Every view of that page asks every shard
- Order IDs aren't unique
> The spread is even but the query doesn't include the key. Shard by user_id so one person's orders live together.
Q: Why create 1,024 logical shards when you have 4 machines?
- To make queries faster
* So growth means moving whole shards, without rehashing any row
- Databases require it
> The key-to-shard rule never changes. Only the shard-to-machine map does.
```
