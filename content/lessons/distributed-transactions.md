---
title: Transactions across services
summary: Sagas, outboxes and why two-phase commit is usually the wrong tool.
---
An order needs to charge a card, reserve stock and book a courier. Three services, three databases. No single transaction covers them, and any step can fail halfway.

## Two-phase commit

A coordinator asks everyone "can you commit?" If all say yes, it tells them to go ahead. It's correct, but everyone holds locks while waiting. If the coordinator dies in the middle, they wait until it returns. It's used inside some databases and seldom between services.

## Sagas

A saga is a chain of ordinary local transactions, each with an action that undoes it.

| Step | If a later step fails |
| --- | --- |
| Reserve stock | Release it |
| Charge the card | Refund it |
| Book the courier | Cancel the booking |

If booking fails, run the undo steps in reverse. Other people can see the in-between states, so give them names. An order that's "pending" is honest.

**Orchestration** has one service direct the steps, which is easy to follow. **Choreography** has services react to each other's events, which couples them less and is harder to trace. Beyond three steps, prefer orchestration.

Put the step that's hardest to undo last. You can't un-send an email.

## The outbox

Even one service has this problem. It saves an order, then publishes "order placed". If it crashes in between, the rest of the system never hears.

```sql
BEGIN;
INSERT INTO orders (id, total) VALUES (8841, 5900);
INSERT INTO outbox (topic, payload) VALUES ('order.placed', '{"id":8841}');
COMMIT;
```

Both rows are saved together or not at all. A separate process reads the outbox and publishes. It may publish twice after a crash, so consumers must be [idempotent](/learn/idempotency).

> **Remember:** before building a saga, ask whether these things belong in one service. The simplest distributed transaction is a local one.

```quiz
Q: In a saga, the refund step itself fails. What now?
- Give up and log it
* Keep retrying until it works, and alert a person if it doesn't
- Undo the refund
> Undo steps must eventually succeed, so they need to be idempotent and retried. Some will need a human.
```
