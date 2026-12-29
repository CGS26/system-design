---
title: Payments
ask: Move money exactly once, keep perfect records, and cope with a provider that doesn't answer.
level: Harder
preset: payments
focus: Idempotency, ledgers
---
## What it must do

- Charge a customer through an outside provider
- Refund them
- Show a correct balance and history to merchants

Correctness comes first, by a long way. Slow is acceptable. Wrong isn't.

## The numbers

10 million payments a day is 120 a second, perhaps 600 at peak. Each writes a few rows, and one good relational database can take that. **This isn't a scaling problem.** It's a correctness problem, and saying so is half of a good answer.

## Interface and data

```http
POST /payments
Idempotency-Key: 5f1c9a52-…
{ "amount": 5900, "currency": "EUR", "source": "card_tok_81" }
```

Amounts are whole numbers of cents. Never use floating point for money: `0.1 + 0.2` isn't `0.3`.

## The design

```sim payments
Take the ledger down. The standby is promoted and payments continue.
```

## The ledger

Don't store a balance and edit it. Record movements, and never change one. Each has two sides that add up to zero.

| Entry | Account | Amount |
| --- | --- | --- |
| 1 | Customer card | −59.00 |
| 1 | Merchant | +57.50 |
| 1 | Our fee | +1.50 |

This is **double-entry bookkeeping**, five centuries old. A balance is the sum of its entries. A refund is a new entry, not an edit. If the total isn't zero, there's a bug, and you'll know the same day.

## When the provider doesn't answer

You asked for a charge and the call timed out. Did it work? The states make this manageable:

`created → sending → succeeded | failed | unknown`

1. Save the payment as `sending` **before** calling. If you crash, you still know that you tried.
2. Call with a key of your own, so the provider can spot repeats.
3. On a timeout, mark it `unknown`. Don't guess.
4. A background job asks the provider what happened and settles it.

Providers also send webhooks. Those arrive late, twice or out of order, so check the signature, deduplicate by event ID and only allow valid state changes.

## Reconciliation

Each day, compare your ledger with the provider's report and the bank statement. Anything that doesn't match goes to a person. This isn't an extra. It's the part that catches every mistake the rest of the design missed.

## Consistency

Synchronous replication, so that a confirmed payment survives losing a machine. If the standby can't be reached, stop taking payments rather than risk losing one. Here, refusing is right.

## What breaks

- **Two identical requests at once.** The unique key in the database lets one through.
- **Card details.** Don't store them. Let the provider hold them and keep only a token.
- **Fraud checks.** Run quick ones before charging and slower ones afterwards, with the power to refund.

## What we traded

We chose errors over wrong answers, and pay with extra latency and some downtime.
