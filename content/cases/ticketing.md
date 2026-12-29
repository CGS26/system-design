---
title: Ticket sales
ask: Sell 50,000 seats to two million people who all arrive at 10:00.
level: Harder
preset: ticketing
focus: Contention, fairness
---
## What it must do

- Show which seats are free
- Hold a seat while someone pays
- Never sell a seat twice

Fairness matters as well. So does staying up at 10:00:00, which is the only moment that counts.

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Normal traffic | | 500 a second |
| At opening | 2M people refreshing every 5 seconds | 400,000 a second |
| Seats | | 50,000 |

Forty people want each seat. Serving all of them quickly only means telling 97% "sold out" quickly. The real task is letting people in at a rate the database can take.

## The design

```sim ticketing
Push traffic past the waiting room's limit. The seats database never notices.
```

## The waiting room

A static page on the CDN gives each visitor a place in line. Every few seconds it asks whether it's their turn. When it is, they get a signed pass that lets them through the gateway for ten minutes.

To be fair, open the room early and put everyone who arrived before 10:00 in random order. Otherwise bots win by milliseconds.

## Holding a seat

```sql
UPDATE seats
SET held_by = 'u81', held_until = now() + interval '8 minutes'
WHERE event_id = 5 AND seat = 'B14'
  AND sold = false AND (held_until IS NULL OR held_until < now());
```

One row changed means it's yours. None means someone was quicker. The database settles the race, with no extra locking service. An expired hold needs no clean-up job, because the condition already ignores it.

For standing areas with no seat numbers, don't make everyone fight over one "remaining" row. Create a row for each ticket and take any free one with `FOR UPDATE SKIP LOCKED`.

## The seat map

Thousands of people look at the map, and it's out of date as soon as it's drawn. Accept that. Cache it for a second or two, and let the `UPDATE` above have the final word. Say "just taken, here are similar seats" kindly.

## Paying

1. Create the order with an idempotency key.
2. Call the payment provider, *outside* any database transaction.
3. On success, mark the seat sold, if the hold is still yours.
4. If the hold ran out meanwhile, refund automatically.

Step 4 will happen. Make holds comfortably longer than the payment time limit to keep it rare.

## What breaks

- **The payment provider slows down.** Let in fewer people, and extend existing holds.
- **Bots.** Limit by account, require sign-in before the queue and cap tickets per person.
- **The queue itself.** It has to be the simplest and strongest part, because everyone depends on it.

## What we traded

Most people wait in line, and in exchange the sale works. An honest queue beats a site that falls over.
