---
title: Idempotency
summary: Make doing it twice the same as doing it once, and most failures become harmless.
---
You send a payment and the connection drops. Did it go through? You can't know. If you retry you may pay twice. If you don't, you may not have paid at all.

An operation is **idempotent** if repeating it changes nothing further. Then the answer to every doubt is "send it again".

| Naturally idempotent | Not idempotent |
| --- | --- |
| Set the name to Ana | Add 10 to the balance |
| Delete order 7 | Create an order |
| Mark as read | Send an email |

## Idempotency keys

For the right-hand column, the client creates a unique key for each *intention* and sends it with every attempt.

```http
POST /payments
Idempotency-Key: 5f1c9a52-7f0e-4c1b-9a53-0c7c1f3f1f0a
```

The server records the key together with the result:

```sql
INSERT INTO idempotency (key, request_hash, status)
VALUES ($1, $2, 'started')
ON CONFLICT (key) DO NOTHING;
```

- **Row inserted:** first time. Do the work and store the response.
- **Conflict, finished:** return the stored response.
- **Conflict, still running:** return 409 and let them retry shortly.
- **Same key, different request:** reject it. It's a bug in the client.

The insert has to come first and be atomic. "Check, then insert" leaves a gap for two requests to slip through.

## "Exactly once"

A network can deliver a message at most once or at least once. Not exactly once, because the confirmation can be lost too. Systems that say "exactly once" mean at-least-once delivery with duplicates ignored. The *effect* happens once.

```lab delivery-guarantees
```

## Finding the right key

A good key names the *intention*, not the attempt.

| Situation | Key |
| --- | --- |
| Button in an app | A UUID made when the form opens |
| Monthly invoice | `customer-81/2026-03` |
| Handling an event | The event's own ID |
| Sending a notice | `order-901/shipped` |

Keys built from the data are the most robust. A job that restarts from nothing still produces the same one. A random key is lost if the app crashes before saving it.

Limit each key to one customer, so nobody can collide with or guess someone else's.

## Four ways to get it

1. **Set, don't add.** `status = 'paid'` can be repeated. `total = total + 5` can't.
2. **Let a unique constraint refuse the second.** `UNIQUE (order_id, type)` on a payments table.
3. **Change only from the expected state.** `UPDATE orders SET status = 'shipped' WHERE id = 7 AND status = 'paid'`. The second attempt changes no rows.
4. **Remember what you've processed**, with a table of keys.

Try them in that order. The first three need no extra table.

## The crash in the middle

You record the key as "started", call the card company, and crash before saving the result. On retry you find "started". Was the card charged?

- **If the other side accepts a key**, send the same one again. It returns the original result. This is the best answer, so pass keys all the way down.
- **If it doesn't**, ask it: "is there a payment with my reference 901?"
- **If you can't ask**, mark it for a person to check. Don't guess with money.

Save progress in steps so a retry can pick up where you left off: `started → charged → recorded → done`.

## How long to keep keys

Longer than any retry could arrive. For an API, 24 hours is common. For queue consumers, longer than the queue keeps messages, including those someone may replay from the dead letter queue next week.

## Messages that arrive out of order

Idempotency handles repeats, not order. If "address changed to B" is processed, and then a delayed copy of "address changed to A" arrives, you go back in time. Include a version number and ignore anything older:

```sql
UPDATE customers SET address = $1, version = $2
WHERE id = $3 AND version < $2;
```

## Does the whole chain hold?

One link that isn't idempotent breaks it. Follow the path: browser, gateway, service, queue, worker, outside company. At each arrow ask, "if this is sent twice, what happens?" Draw it once for any flow involving money.

## Testing it

In your test environment, deliver every message twice and send every request twice. If nothing changes, you have it. This finds more real bugs than most other tests, and takes an afternoon to set up.

```quiz
Q: When should the client create the idempotency key?
- On each attempt
* Once per user action, reused on every retry
- The server should create it
> A fresh key on each attempt makes each retry look new, which defeats the purpose.
Q: A billing job crashes and restarts from the beginning. Which key prevents double invoices?
- A random UUID made at the start of the job
* Customer ID plus the month
- The current time
> The restarted job works out the same key, so the unique constraint refuses the second invoice. Random and time-based keys would be new.
```
