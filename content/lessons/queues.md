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

## How a queue hands out work

1. A worker asks for a message.
2. The queue gives it one and **hides** it from others for a set time, the *visibility timeout*.
3. The worker finishes and confirms. The queue deletes the message.
4. If no confirmation arrives in time, the message becomes visible again.

Set that time longer than the work normally takes. If it's 30 seconds and a job takes 40, a second worker starts the same job while the first is still going. For long jobs, have the worker extend it as it goes.

## Delivery guarantees

| Guarantee | Confirm | Risk |
| --- | --- | --- |
| At most once | Before the work | Lost if the worker crashes |
| At least once | After the work | Repeated if it crashes before confirming |
| "Exactly once" | After, with duplicates ignored | Needs [idempotent](/learn/idempotency) work |

## Push or pull

With **pull**, workers ask when they're ready, so they're never overloaded. With **push**, the broker sends as messages arrive. It's quicker, and needs a limit on unconfirmed messages (often called **prefetch**). With a prefetch of 1,000 and slow jobs, one worker sits on a pile while others are idle. For slow jobs, set it to 1.

## Back-pressure

When the queue grows faster than you can work, something must give. The choices are:

- **Add workers**, if the thing they depend on can take it. Fifty more workers may just crush the database.
- **Slow the producer**, by refusing new work with `429` or `503`.
- **Drop** what's no longer useful. An hour-old "is typing" message is worthless.
- **Prioritise**, with separate queues for urgent and bulk.

Telling the sender to slow down is called **backpressure**. An unlimited queue hides overload until memory runs out. **Always set a maximum length**, and decide what happens when it's reached.

## How long to clear a backlog

> Time to clear = backlog ÷ (processing rate − arrival rate)

A million messages waiting, workers doing 1,200 a second and 1,000 arriving: 1,000,000 ÷ 200 = 5,000 seconds, nearly 1.5 hours. Doubling to 2,400 a second takes 12 minutes. Work this out *before* an incident.

If users only care about recent items, handle the **newest first** during a backlog, and the old ones when it's quiet.

## Retrying well

- Wait longer after each failure: 1 minute, 5, 30.
- Tell a **temporary** failure (timeout) from a **permanent** one (bad address). Don't retry the second kind.
- After about five attempts, move to the dead letter queue with the error attached.
- Watch the dead letter queue. One that nobody reads is a slow way of deleting data.
- Build a tool to send messages back after a fix.

## Large and sensitive messages

Queues like small messages, and many cap them at a few hundred KB. Put a large file in the [object store](/learn/object-storage) and send its address. Leave out personal data where you can, since messages end up in logs and dead letter queues.

## Which product?

| Need | Consider |
| --- | --- |
| Simple, nothing to run | SQS or another cloud queue |
| Routing rules, priorities | RabbitMQ |
| Many readers, replay | [Kafka](/learn/event-streams) |
| Already have PostgreSQL, modest load | A jobs table with `SKIP LOCKED` |
| Delays and complex steps | A [workflow engine](/learn/job-scheduling) |

## Lines that aren't first come, first served

A **priority queue** serves urgent work first. Under constant load, low-priority work may never run, so reserve a share of workers for it. Separate queues are usually easier to reason about than priorities inside one.

A **delay queue** holds a message until a set time: "cancel this order in 30 minutes if it isn't paid". Many brokers support this up to a limit. For longer delays, store the time in a database table and let a job collect whatever is due.

```quiz
Q: The queue grows every weekday and empties every night. Is that a problem?
- Yes, a queue should always be empty
* Only if messages wait longer than users will accept
- Yes, it will overflow
> The average is under control. Whether it's acceptable depends on how long the oldest message waits.
Q: Jobs take 60 seconds and the visibility timeout is 30. What will you see?
- Nothing unusual
* The same job run by two workers
- Messages are lost
> The queue assumes the first worker died and hands the job to another. Set the timeout above the longest normal job.
```
