---
title: Event streams
summary: A log that many readers can replay, and when to prefer it to a queue.
---
A queue is a to-do list: take an item, do it, it's gone. A **stream** is a diary: events are written in order and stay there. Any number of readers go through at their own pace, and a new one can start from the beginning.

| | Queue | Stream |
| --- | --- | --- |
| After reading | Message removed | Event stays |
| Readers | Share the work | Each group sees everything |
| Replay | No | Yes |
| Examples | SQS, RabbitMQ | Kafka, Kinesis |

"Send this email" is a job for a queue. "An order was placed" is an event that billing, analytics and stock may all care about, today and next year.

## Partitions

A stream is split into partitions, and order holds within each one. Events with the same key go to the same partition, so everything about order 8841 stays in sequence.

Within a group, each partition has one reader. Twelve partitions means at most twelve readers working at once, so start with more than you need.

## Offsets

A reader remembers its position, called an **offset**. Save it *after* doing the work and a crash repeats some events. Save it *before* and a crash skips some. Nearly everyone chooses the first and makes the work idempotent.

```lab consumer-groups
```

## Building on a log

- **Change data capture** turns database changes into events, which keeps a search index or cache in step.
- **Event sourcing** stores the events as the truth and works out current state from them. You get a perfect history, and more work for every simple question.
- **Stream processing** computes running results, such as sales per minute. Events arrive late, so you have to decide how long to wait for stragglers.

## Inside a log-based broker

Each partition is a file that's only ever appended to. Writing at the end of a file is the fastest thing a disk does, and readers usually read what was just written, which is still in memory. That's how one broker can move hundreds of megabytes a second.

- **Producers** choose a partition, by key or in turn.
- **Brokers** store partitions, and copy each to other brokers.
- **Consumer groups** share out partitions among their members.

## Choosing the key

The key decides both order and balance.

| Key | Order kept for | Risk |
| --- | --- | --- |
| None | Nothing | Even spread |
| `order_id` | Each order | Even spread |
| `customer_id` | Each customer | One huge customer fills a partition |
| `country` | Each country | Badly uneven |

Choose the smallest thing that needs order. Remember that adding partitions later changes which one a key goes to, so order breaks at that moment. Start with enough.

## Not losing events

In Kafka's terms, three settings work together:

- `acks=all`: wait until all in-sync copies have it
- three copies of each partition
- `min.insync.replicas=2`: refuse writes if fewer than two copies are up

With these, losing one broker loses nothing and stops nothing.

## Consumer lag

**Lag** is how far a group is behind the newest event. It's the number to alert on. If it rises steadily, consumers are too slow: add members, up to the number of partitions, or do less for each event.

When a member joins or leaves, partitions are shared out again. This **rebalance** can pause the group. Frequent rebalances usually mean that processing takes so long the broker thinks the member has died.

One bad event can stop a partition, since the reader can't skip ahead. Move it to a separate topic, record it and carry on.

## How long to keep events

- **By time or size**: "seven days". Good for logs and activity.
- **Compaction**: keep only the *latest* event for each key. The stream becomes a table that you can rebuild from scratch, with the current address of every customer.
- **Tiered storage** moves old data to an object store, which makes keeping years affordable.

## Changing the shape of events

Events live for a long time and have readers you've never met. So treat the format as a public API. Use a schema (Avro or Protobuf) with a **schema registry** that rejects changes that would break readers. Add optional fields. Never reuse a name with a new meaning.

## Change data capture up close

A connector reads the database's own log and publishes each change:

```json
{ "table": "users", "op": "update", "before": { "city": "Pune" }, "after": { "city": "Delhi" }, "lsn": 88123 }
```

Nothing in the app has to change, and no change is missed, even one made by hand. The catch is that readers now depend on your *internal tables*. For events meant for others, an [outbox](/learn/distributed-transactions) with a designed format is better.

[Event-driven design](/learn/event-driven) and [batch and stream processing](/learn/batch-and-stream) continue from here.

```sim change-capture
Take the indexer down. Users don't notice, and it catches up when it returns.
```

```quiz
Q: A new fraud team wants to run its model on last month's payments. Which makes that easy?
- A queue
* A stream that keeps 90 days of events
- A cache
> They start a new reader at the oldest offset. Nobody else is affected.
Q: A topic has 6 partitions and you run 10 consumers in one group. How many are working?
- 10
* 6
- 1
> Each partition goes to one member of a group, so four are idle. More partitions would let more work.
```
