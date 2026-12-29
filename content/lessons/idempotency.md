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

```quiz
Q: When should the client create the idempotency key?
- On each attempt
* Once per user action, reused on every retry
- The server should create it
> A fresh key on each attempt makes each retry look new, which defeats the purpose.
```
