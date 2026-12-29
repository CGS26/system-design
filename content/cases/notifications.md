---
title: Notification system
ask: Send the right message by push, email or SMS, quickly, and only once.
level: Intermediate
kind: Messaging
focus: Queues, priorities
---
## What it must do

- Accept a message from any internal service
- Respect each person's choices and quiet hours
- Send by push, email or SMS, and retry failures

A sign-in code must arrive in seconds. A weekly summary can take an hour.

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Ordinary day | 50M users × 5 ÷ 86,400 | 2,900 a second |
| Breaking news | 50M in 5 minutes | 167,000 a second |

The second row is why sending can't happen inside the request.

## Interface and data

```http
POST /notifications
{ "user": "u_81", "type": "order_shipped", "key": "order-901-shipped", "data": { "order": 901 } }
```

Callers say *what happened*, not how to say it. Templates, languages and channels are this system's job. The `key` prevents duplicates.

## The design

```sim notifications
Take the bulk workers down. Urgent messages carry on.
```

1. The API checks preferences and drops anything unwanted.
2. The message joins a queue chosen by urgency.
3. Workers fill in the template and call the provider.
4. The result is saved.

## Separate queues

With a single queue, a marketing campaign of 50 million messages puts somebody's sign-in code behind it. Use separate queues and separate workers for urgent and bulk. Split by provider too, so a slow SMS company doesn't hold up email.

## Once, as far as possible

Before sending, a worker inserts the `key` into a table where it must be unique. If it's already there, skip.

There's still a gap: the worker sends, then crashes before recording it. Did it go? You can't know. Choose per type. A repeated "your parcel has shipped" is harmless. For SMS, which costs money, pass the key to the provider if it supports one.

## Too many messages

People switch off noisy apps for good. Combine similar events ("Ana and 12 others liked your photo") by waiting a short time, and cap how many each person gets a day. Urgent types ignore the cap.

## What breaks

- **A provider fails.** Retry with growing delays. For sign-in codes, switch to a second provider.
- **Dead phone tokens.** Providers say when an app was removed. Delete the token, or your failure rate climbs.
- **Quiet hours.** Store each person's time zone and check it when sending, not when queueing.

## What we traded

More queues to look after, in return for urgent messages that never wait behind bulk ones.
