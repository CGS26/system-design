---
title: Money, stock and bookings
summary: Double-entry ledgers, reservations that expire, overselling, and how to match buyers with sellers.
---
Some numbers must be right. Not nearly, not eventually. Money, seats and stock all share the same few patterns.

## Storing money

- Use **whole numbers** of the smallest unit, or an exact decimal type. Never floating point: `0.1 + 0.2` isn't exactly `0.3`.
- Store the **currency** beside every amount. Yen have no cents, and Kuwaiti dinars have three decimal places.
- Decide how to **round**, in one place. Splitting $10.00 three ways leaves a cent, and somebody has to get it.
- Keep the **exchange rate** you used, with the transaction.

## Double-entry ledgers

The simple way is a `balance` column that you change. When it's wrong, there's no way to find out why. Accountants solved this five centuries ago with **double-entry** bookkeeping. Money never appears or vanishes. It moves from one account to another.

| Entry | Account | Amount |
| --- | --- | --- |
| 1 | Customer card | −50.00 |
| 1 | Seller | +47.00 |
| 1 | Our fees | +3.00 |

Three rules:

1. The lines of each entry add up to **zero**.
2. Entries are **never changed or deleted**. To correct one, add its opposite.
3. A balance is the **sum** of an account's lines.

Adding up millions of lines is slow, so keep a stored balance as well, changed in the same transaction. It's a cache. The entries are the truth, and a nightly job checks that they agree.

## Pending and settled

Card payments happen in two steps. **Authorise** reserves the money. **Capture** takes it, often when goods ship. Show *pending* and *available* separately. An authorisation expires after some days, so don't wait too long.

## Reconciliation

Your records say one thing, the bank's file says another. Every day, match them line by line. **Reconciliation** finds payments they have and you don't, amounts that differ, and refunds that never arrived. Some difference is certain. What matters is that you find it before a customer does.

## The last ticket

Two people click "buy" on the last seat. Reading the count and then writing it lets both succeed. Do it in one step:

```sql
UPDATE stock SET available = available - 1
WHERE item = :item AND available > 0;
```

If no row changed, it's sold out. For most shops, this single statement is the entire answer.

## Reservations

A buyer needs ten minutes to pay, so hold the seat for them:

```text
available -> held (until 10:12) -> sold
     ^            |
     +--- expires-+
```

- Store the expiry time, and treat an expired hold as free *when reading*. A cleanup job can then be late without harm.
- Check the hold again when payment arrives. If it expired and someone else has the seat, refund immediately.
- Limit how many one person can hold, or bots will hold everything.

Try a ticket sale under load:

```sim ticketing
```

## Bookings over dates

A hotel sells *room types for nights*, not particular rooms. Keep one row for each type and night with a count, and book three nights by changing three rows in one transaction, always in date order to avoid a deadlock. If one is full, none are booked.

For particular things, such as a meeting room, let the database refuse overlaps. PostgreSQL's exclusion constraints do exactly that.

## When one item is very hot

A sale begins, and 50,000 people want one product. They all queue for one row.

| Approach | Gain | Price |
| --- | --- | --- |
| Split the count into 10 rows | About 10 times faster | "Sold out" is harder to know |
| Count in Redis, save later | Very fast | A crash may lose some |
| One queue for each item | Calm, and in order | People wait for an answer |
| **Waiting room** in front | Protects everything | Must feel fair |

## Overselling on purpose

Stock counts are never perfect. Things break, get stolen, or were counted wrongly. A strict system still oversells now and then. Airlines sell more seats than they have, because some passengers don't come. Ask what an oversell costs. For books, apologise and reorder. For a concert seat, never.

## Matching buyers and sellers

An exchange keeps an **order book** for each product: offers to buy, highest first, and offers to sell, lowest first. When the best buyer's price reaches the best seller's, they trade. Equal prices are served in order of arrival.

The **matching engine** runs on *one thread*, in memory, for each product. That sounds wrong until you see why. Order matters absolutely, and one thread without locks handles hundreds of thousands of orders a second. It writes each incoming order to a log first, and standby machines replay the same log to reach the same state. The [stock exchange case](/cases/stock-exchange) builds one.

## Proving it's right

- Give every request that moves money an [idempotency key](/learn/idempotency).
- Check your rules constantly: all entries add up to zero, and nothing's below zero.
- Record who did what. Require two people for large manual changes.
- Test with crashes at each step, not only with success.

> **Remember:** record movements, not balances. Take the last item in one step. Check against the outside world every day.

```quiz
Q: A ledger entry was wrong. How do you fix it?
- Edit the amount
- Delete it
* Add an entry that reverses it, then the right one
> History stays complete, and the balance is right again.
Q: The job that frees expired holds is an hour late. How do you avoid showing seats as taken?
* Treat a hold as free once its time has passed, whenever you read it
- Run the job every second
- Remove holds
> Correctness then depends on the stored time, not on the job.
```
