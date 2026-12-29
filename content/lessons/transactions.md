---
title: Transactions and isolation
summary: What the database promises when two people change the same thing at the same moment.
---
A transaction groups changes so they all happen or none do. The promise has four parts, known as ACID.

- **Atomic**: all or nothing.
- **Consistent**: rules you declared, such as "balance ≥ 0", still hold.
- **Isolated**: transactions running together don't trip over each other.
- **Durable**: once confirmed, it survives a crash.

Isolation is the one with a dial.

| Level | Still possible |
| --- | --- |
| Read committed | Reading the same row twice gives different answers |
| Repeatable read | Write skew |
| Serializable | Nothing. As if they ran one at a time |

PostgreSQL defaults to read committed, and MySQL to repeatable read. Many teams don't know which one they rely on.

## The lost update

Two people buy the last ticket. Both read `left = 1`. Both write `left = 0`. Two tickets sold.

Three fixes:

```sql
-- 1. Let the database do the arithmetic
UPDATE events SET left_count = left_count - 1 WHERE id = 9 AND left_count > 0;

-- 2. Lock the row before reading
SELECT left_count FROM events WHERE id = 9 FOR UPDATE;

-- 3. Check nothing changed since you read
UPDATE events SET left_count = 0, version = 6 WHERE id = 9 AND version = 5;
```

The first is best when it fits. The third, **optimistic locking**, suits cases where conflicts are rare. The second suits cases where they're common.

## Keep them short

A transaction holds locks. Never call a payment provider or send an email inside one. If that call takes 30 seconds, everyone else waits 30 seconds.

```quiz
Q: Two doctors are on call and the rule is "at least one must be". Both go off call at the same moment, and each check sees two on call. What is this?
- A dirty read
* Write skew
- A deadlock
> Each change was valid alone. They touched different rows, so row locks on the updated rows didn't help. Serializable isolation would catch it.
```
