---
title: Processing large amounts of data
summary: MapReduce, Spark, windows and watermarks. How to compute over more data than one machine can hold.
---
Some answers need all the data: yesterday's totals, a search index, recommendations for everybody. There are two ways to get them.

| | Batch | Stream |
| --- | --- | --- |
| Input | A finished set | Never ends |
| Runs | Hourly or nightly | All the time |
| Delay | Minutes to hours | Seconds |
| A mistake | Fix it and run again | Harder to undo |
| Tools | Spark, warehouse SQL | Flink, Kafka Streams |

## MapReduce, the idea underneath

Count words in a billion pages, on a thousand machines:

1. **Map.** Each machine reads its own part and emits `(word, 1)`.
2. **Shuffle.** All pairs with the same word go to the same machine.
3. **Reduce.** That machine adds them up.

Two things make it work. **Send the code to the data**, not the other way round. And if a machine dies, **run its piece again elsewhere**. That's safe because each piece reads fixed input and has no side effects.

**The shuffle is the expensive part**, since everything crosses the network. A **combiner** adds up locally first, sending `(the, 5210)` instead of `(the, 1)` 5,210 times.

## Spark and what came after

MapReduce writes to disk between every step. **Spark** keeps data in memory and plans the whole chain of steps at once. If a part is lost, it's recalculated from the recorded steps.

Today you mostly write SQL or table operations, and the engine plans it. You still need to recognise what makes it slow:

- **Skew.** One key has half the data, so 999 tasks finish and one runs for an hour. Split that key by adding a random suffix, then combine.
- **Large joins.** If one side is small, copy it to every machine (**broadcast join**) and skip the shuffle.
- **Too many small files.** Opening them takes longer than reading them. Merge them.
- **Stragglers.** One slow machine. Start a second copy of its task and use whichever finishes first.

## Streaming: time is the hard part

"Sales per minute" sounds clear, until you ask *which* minute.

- **Event time**: when it happened.
- **Processing time**: when you saw it.

A phone in a tunnel sends its 10:02 event at 10:09. If you count by processing time, your numbers change with network trouble, and a replay gives different results. Use event time.

## Windows

| Window | Example |
| --- | --- |
| **Tumbling** | Each minute, no overlap |
| **Sliding** | The last 5 minutes, updated every 10 seconds |
| **Session** | Until 30 minutes pass with no activity |

## Watermarks

When can you close the 10:02 window? A **watermark** is the system saying "I believe I've seen everything up to 10:02". Often it's the latest event time minus an allowance, say 30 seconds.

- A short allowance gives quick answers that miss some events.
- A long one gives complete answers that arrive late.

For events later than that, drop them, send them to one side, or **correct** the result already published. Decide which on purpose, because ignoring the question means dropping them.

```lab late-events
```

## State and exactly once

Counting needs memory, and machines fail. The processor regularly saves a **checkpoint**: its state *together with* its position in the input. After a crash it returns to both and continues. Inside the system, each event counts once.

Outside is another matter. If results go to a database, make those writes [idempotent](/learn/idempotency), or commit them along with the checkpoint.

## Joining streams

- **Stream with table**: add the customer's name to each order. Keep a local copy of the table, updated from its own stream.
- **Stream with stream**: match ad views to clicks within an hour. You must hold an hour of both in memory.

## Lambda and Kappa

**Lambda**: a stream gives quick approximate results, a batch job gives correct ones later, and you merge them. Everything is written twice, in two systems, and the results drift apart.

**Kappa**: only the stream. To fix a mistake, replay the log through a new version alongside, then switch. It's simpler, and needs a log that keeps enough history. Engines that run the same code on both batch and stream have made this argument less heated.

## Choosing

Start with batch. Ask what would be *done* differently with an answer in ten seconds instead of an hour. Fraud checks, live prices and alerts have a good reply. Most reports don't.

```quiz
Q: A stream job counts by processing time. After an hour's outage, it catches up. What does the graph show?
- The correct history
* A gap, then a huge false spike
- Nothing unusual
> All the delayed events are counted at the moment they're read. Event time would put them where they belong.
Q: 99% of a Spark job's tasks finish in a minute and one runs for an hour. What's the likeliest reason?
* One key holds far more data than the others
- The cluster is too small
- The code has a bug
> This is skew. More machines won't help one oversized piece. Split the key or broadcast the smaller table.
```
