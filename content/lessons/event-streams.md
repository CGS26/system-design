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

## Building on a log

- **Change data capture** turns database changes into events, which keeps a search index or cache in step.
- **Event sourcing** stores the events as the truth and works out current state from them. You get a perfect history, and more work for every simple question.
- **Stream processing** computes running results, such as sales per minute. Events arrive late, so you have to decide how long to wait for stragglers.

```quiz
Q: A new fraud team wants to run its model on last month's payments. Which makes that easy?
- A queue
* A stream that keeps 90 days of events
- A cache
> They start a new reader at the oldest offset. Nobody else is affected.
```
