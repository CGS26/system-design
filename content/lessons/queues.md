---
title: Message queues
summary: Do it later, do it steadily, and survive the spike.
---
When someone signs up, you need to save their account now. The welcome email can wait. A queue holds the work that can wait, and workers take it at their own pace.

```sim async-queue
Take the workers down and watch messages pile up. Bring them back and nothing was lost.
```

Queues give you three things:

- **Quick replies.** The user doesn't wait for slow work.
- **Smoothing.** A spike becomes a backlog instead of an outage.
- **Separation.** The email service can be down for an hour and nobody signing up will know.

## What queues can't do

If work arrives faster than you finish it *on average*, the queue grows forever. It buys time, not capacity. Watch the **age of the oldest message**. It tells you how far behind you are better than the length does.

## Delivery

Most queues deliver **at least once**. A worker takes a message, does the work, then confirms. If it dies before confirming, someone else gets the message again. So workers must be [idempotent](/learn/idempotency).

## Messages that always fail

One malformed message can be retried forever and block the rest. After a few attempts, move it to a **dead letter queue**, raise an alert and carry on.

## Order

Several workers finish in an unpredictable order. If order matters within, say, one customer, send that customer's messages to the same partition. Asking for order across everything limits you to a single worker.

```quiz
Q: The queue grows every weekday and empties every night. Is that a problem?
- Yes, a queue should always be empty
* Only if messages wait longer than users will accept
- Yes, it will overflow
> The average is under control. Whether it's acceptable depends on how long the oldest message waits.
```
