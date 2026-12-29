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

```lab commit-or-undo
```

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

## Two-phase commit, step by step

**Phase 1, prepare.** The coordinator asks each participant to get ready. Each writes its changes to disk, holds its locks and answers yes or no. A yes is a promise it can't take back.

**Phase 2, commit.** If all said yes, the coordinator records "commit" and tells everyone. If any said no, it tells everyone to abort.

The weak point is between the two. A participant that said yes and hears nothing is **in doubt**. It can't commit or abort by itself, and its locks stay held. Real systems fix this by making the coordinator itself a [consensus](/learn/consensus) group, as Spanner does.

**Three-phase commit** tries to avoid blocking, but only works if the network never splits, so it's seldom used.

## Designing a saga

Take a holiday booking: flight, hotel, card payment.

| # | Step | Undo | Kind |
| --- | --- | --- | --- |
| 1 | Hold flight | Release hold | Can be undone |
| 2 | Hold hotel | Release hold | Can be undone |
| 3 | Charge card | | **Point of no return** |
| 4 | Confirm flight | | Must be retried until it works |
| 5 | Confirm hotel | | Must be retried until it works |

Order the steps so that everything reversible comes first, then one deciding step, then only steps that will succeed eventually. Failures before step 3 go backwards. Failures after it go forwards.

## Living without isolation

Other people can see a saga halfway through. Ways to cope:

- **Semantic lock**: mark the record "pending", and have others respect that.
- **Hold, then confirm**: reserve with an expiry time instead of taking at once. If you crash, holds release themselves. This is also called **try-confirm-cancel**.
- **Read again** before the final step, in case something changed.
- **Order-free updates**: "subtract 3", not "set to 7".

## Orchestration in practice

The orchestrator is a state machine saved in a database. After each step it records where it is, so a restart continues from there. You can build it with a table and a worker, or use a workflow engine such as Temporal or AWS Step Functions, which do the saving, timers and retries for you.

Every step must be idempotent, because the orchestrator may crash after doing it and before recording it.

## The inbox

The outbox makes sure a message is *sent*. The **inbox** makes sure it's *handled once*. The receiver stores the message ID in the same transaction as its own change:

```sql
BEGIN;
INSERT INTO inbox (message_id) VALUES ('m-771');  -- fails if already seen
UPDATE stock SET reserved = reserved + 1 WHERE sku = 'lamp';
COMMIT;
```

Outbox, at-least-once delivery and inbox together give an effect that happens exactly once. That's the standard recipe.

## Checking that it all adds up

Bugs will slip through anyway. Run **reconciliation**: a regular job that compares the systems ("every paid order has a shipment", "our total equals the bank's") and reports differences. Payment companies do this every day. It's unglamorous, and it's the net under everything else.

## Which to choose

| Situation | Use |
| --- | --- |
| Same database | A normal transaction |
| One change plus a message | Outbox |
| Several services, can be undone | Saga |
| Shards of one database | Its built-in two-phase commit |
| Must never be seen half-done | Put it in one service |

```quiz
Q: In a saga, the refund step itself fails. What now?
- Give up and log it
* Keep retrying until it works, and alert a person if it doesn't
- Undo the refund
> Undo steps must eventually succeed, so they need to be idempotent and retried. Some will need a human.
Q: In the booking saga, the hotel confirmation fails after the card was charged. What should happen?
- Refund at once
* Keep retrying, since the point of no return has passed
- Ask the user to pay again
> The hold guarantees that the room exists, so confirming will succeed eventually. Refund only if it proves impossible.
```
