---
title: Food delivery
ask: Take an order, get it cooked and carried across town, and show the customer where it is.
level: Advanced
kind: Commerce
focus: Order states, dispatch
---
## What it must do

- Browse nearby restaurants and order
- Offer the order to a courier at the right moment
- Track it live until the door

Three groups who don't know each other must agree on one order: customer, restaurant and courier.

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Orders | 5M a day, most of them in 4 hours | 350 a second |
| Courier positions | 200,000 couriers ÷ 5 seconds | 40,000 a second |
| Menu views | 50M a day, × 5 at dinner | 2,900 a second |

Positions outnumber orders by more than 100 to 1. Keep them apart, so a flood of dots on a map can't slow down paying.

## Interface and data

An order is a state machine. Write down which moves are allowed and refuse the rest.

```sql
UPDATE orders SET state = 'accepted', version = version + 1
WHERE id = 901 AND state = 'placed';
-- 0 rows changed means someone got there first, or it was cancelled.
```

`placed → accepted → cooking → ready → picked_up → delivered`, with `cancelled` reachable from the early states only.

## The design

```sim food-delivery
Take the dispatch workers down. Orders are still accepted and wait their turn.
```

1. Menus come from a cache and change through the restaurant's app.
2. An order is saved with its events in one transaction.
3. Dispatch reads the events and offers the job to couriers.
4. Positions go to a separate stream, and only the latest is kept in memory.

## When to send a courier

Too early, and they stand in a kitchen. Too late, and the food goes cold. Predict two times: cooking, and travel to the restaurant. Send the offer so that they meet.

Don't give each order to the nearest courier the moment it arrives. Collect orders for a few seconds and match the whole group, because a slightly longer trip for one can save ten minutes for another. Batching also lets one courier carry two orders going the same way.

An offer lasts perhaps 30 seconds. If nobody answers, it goes to the next courier. Marking the courier as offered in a single conditional update stops them receiving two at once.

## The promised time

People forgive slow food more than a broken promise. Add up queue, cooking, waiting and travel, each learned from past orders at that restaurant and hour. Show a range, and update it as soon as you know it will slip.

## What breaks

- **The restaurant's tablet is offline.** With no answer in three minutes, ring them automatically. Then cancel and refund.
- **A courier's phone dies.** No position for two minutes raises a flag. After pickup it needs a person, because the food is with them.
- **Dinner rush in the rain.** Demand rises as couriers leave. Raise fees, shrink the delivery area, and lengthen the promise before the queue fails by itself.
- **Payment fails late.** Authorise when ordering and collect on delivery.

## What we traded

Batching makes some customers wait a few seconds longer for a match, so that the average order arrives sooner.
