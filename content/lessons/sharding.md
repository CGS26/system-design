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

## How rows are assigned

| Method | Good | Bad |
| --- | --- | --- |
| Range | Range queries stay on one shard | Hot spots at the end |
| Hash | Even spread | Range queries touch every shard |
| Lookup table | Total control | Another service to run |

With hashing, use [consistent hashing](/learn/consistent-hashing) or a fixed large number of small partitions, so that adding machines moves little data.

## What you give up

- Joins across shards
- Transactions across shards, unless you accept [much more work](/learn/distributed-transactions)
- Unique constraints on anything but the shard key
- Automatic IDs that simply count up

## The celebrity problem

One account with 100 million followers can melt its shard. Hashing doesn't help, because all that traffic has the same key. Cache it, or split that one key into `user:42:0` to `user:42:9` and combine on read.

```quiz
Q: Orders are sharded by order_id. The most common page is "my orders". What's wrong?
- Nothing, hashes spread evenly
* Every view of that page asks every shard
- Order IDs aren't unique
> The spread is even but the query doesn't include the key. Shard by user_id so one person's orders live together.
```
