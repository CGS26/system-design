---
title: Event-driven design, CQRS and event sourcing
summary: Three ideas that often travel together, what each is really for, and when to leave them alone.
---
In most code, one part tells another what to do. In an **event-driven** system, a part announces what *happened*, and others decide what to do about it.

## Commands and events

| | Command | Event |
| --- | --- | --- |
| Says | "Send the invoice" | "Order was placed" |
| Tense | Do this | This happened |
| Receivers | Exactly one | Any number, or none |
| Can be refused | Yes | No, it's already true |
| Who knows whom | Sender knows receiver | Receiver knows sender |

If "events" are named `SendEmailRequested`, they're commands in disguise, and you haven't separated anything.

## What it buys

```sim async-queue
Take the workers down. The part that takes orders doesn't notice.
```

- A new team can react to orders without anyone changing the orders service.
- A slow or broken receiver doesn't harm the sender.
- Peaks are smoothed out.

## What it costs

- **No single place shows the whole flow.** "What happens when an order is placed?" means searching ten codebases. Keep a catalogue of events and who uses them, and carry a trace ID.
- **Everything is a little late.** Screens have to allow for that.
- **Repeats and wrong order** need handling everywhere.
- **Loops**: A's event triggers B, which triggers A.

Use calls where the user is waiting for the answer, and events for what follows.

## How much to put in an event

- **Notification**: `{ "order": 901 }`. Small. Every receiver calls back for details, which can flood the sender.
- **State carried along**: the full order as it was. Receivers need nothing more, and the event becomes a public format you must look after.

The second is usually better for independence. Leave out what others shouldn't see.

## Publish and subscribe

Senders publish to a **topic**. The broker gives each subscriber its own copy. **Fan-out** is the common pattern: one topic feeding several queues, one for each receiving service, so each works at its own pace and has its own retries.

```sim event-backbone
Take any reader down. The other two carry on.
```

## CQRS: separate reading from writing

**Command query responsibility segregation** uses one model for changes and another for reading.

```text
write ──► orders (normalised, strict) ──events──► order_list (flat, fast) ◄── read
```

Writes need rules and transactions. Reads need everything on one row. Trying to serve both with one set of tables makes both awkward.

It comes in degrees:

1. Different code paths over the same tables.
2. A materialised view or a read replica.
3. A separate store fed by events: a search index, a cache, a graph.

Most systems with a search index already do this. The read side is behind by moments, so after a save, show the user their own change.

```sim split-read-write
Take the read store down. Orders still go through.
```

## Event sourcing: keep the events, not the state

Normally you store the balance. With **event sourcing** you store every deposit and withdrawal, and *work out* the balance.

```text
1 AccountOpened   { owner: "Ana" }
2 Deposited       { cents: 10000 }
3 Withdrawn       { cents: 2500 }
→ balance 7500
```

You get a perfect audit trail, the state at any past moment, and new views built from old history.

And you take on:

- **Snapshots**, so you don't replay ten years to show one number.
- **Old formats for ever.** Events from 2019 must still be readable. Convert them as you read.
- **No simple queries.** "Accounts above £1,000" needs a separate read model, so CQRS comes along.
- **Erasing people.** Events never change, but the law may require deletion. Encrypt personal data with a key per person, and [destroy the key](/learn/data-protection).
- **Side effects.** Replaying must not send the emails again.

It suits accounting, trading, bookings and anything where history *is* the business. For user profiles, it's a lot of trouble for nothing. Apply it to one part, never the whole system.

These three are separate choices. You can have events without CQRS, and CQRS without event sourcing.

## Adding a new event safely

1. Name it in the past tense, in the language of the business.
2. Give it an ID, a time, a version, and the ID of the thing it's about.
3. Publish it through an [outbox](/learn/distributed-transactions), so it's never lost or invented.
4. Write its format down where others can find it.
5. Only add optional fields later.

## The other half: the inbox

The outbox makes sure an event is sent. The **inbox pattern** makes sure it's handled once. The receiver stores the event's ID in its own database, in the *same transaction* as the work. If the ID is already there, it has seen this one, and stops.

```quiz
Q: Which of these is an event?
- ChargeCard
* PaymentReceived
- SendReceipt
> It states something that has happened. The others tell someone what to do.
Q: You use event sourcing and need "all customers in Delhi". What do you do?
- Replay every event on each request
* Keep a read model, updated by events
- Add an index to the event log
> The log is good at history for one thing. Questions across many things need a separate view.
```
