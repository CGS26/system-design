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

## Three ways reading goes wrong

- **Dirty read**: you see a change that is later undone.
- **Non-repeatable read**: you read a row twice and it differs, because someone committed in between.
- **Phantom**: you run a search twice and new rows appear.

And two ways writing goes wrong:

- **Lost update**: two people read, both change, and one change vanishes.
- **Write skew**: two people check a shared rule, then change *different* rows, breaking it together.

| Level | Dirty read | Non-repeatable | Phantom | Write skew |
| --- | --- | --- | --- | --- |
| Read uncommitted | Possible | Possible | Possible | Possible |
| Read committed | No | Possible | Possible | Possible |
| Repeatable read | No | No | Depends | Possible |
| Serializable | No | No | No | No |

The names are standard and the details aren't. PostgreSQL's repeatable read also prevents phantoms. Check your own database's manual.

```lab isolation
```

## How it's done: locks and versions

**Two-phase locking** takes locks as it goes and releases them all at the end. Readers block writers and writers block readers. Correct, and slow when busy.

**MVCC** keeps several versions of each row. A transaction sees the versions that were current when it began. Readers never block writers. PostgreSQL, MySQL and Oracle all do this. The cost is cleaning up old versions, which PostgreSQL calls **vacuum**. A transaction left open for hours prevents cleaning, and the table swells.

**Serializable snapshot isolation** runs on versions, watches for dangerous patterns, and cancels one of the transactions. Your code must be ready to retry.

## Deadlocks

Transaction 1 locks A and wants B. Transaction 2 locks B and wants A. Neither can move. The database notices and cancels one.

You can avoid most by always locking in the same order, for example by lowest ID first. And always be ready to retry, because you can't avoid all of them.

## Moving money properly

```sql
BEGIN;
SELECT id FROM accounts WHERE id IN (3, 8) ORDER BY id FOR UPDATE;
UPDATE accounts SET balance = balance - 500 WHERE id = 3 AND balance >= 500;
-- no row changed? ROLLBACK: not enough money
UPDATE accounts SET balance = balance + 500 WHERE id = 8;
INSERT INTO ledger (from_id, to_id, amount) VALUES (3, 8, 500);
COMMIT;
```

It locks in ID order, checks the balance in the same statement that changes it, and records what happened.

## How "durable" works

Before confirming, the database writes the change to a **write-ahead log** and forces it to disk. Tables are updated later. After a crash, it replays the log. Appending to a log is quick, which is why this is faster than updating tables directly. The same log feeds [replicas](/learn/replication).

Forcing to disk is the slow part, so databases group several commits into one. You can switch it off and go faster, and lose the last moments in a crash. Know which setting you have.

## Choosing in practice

1. Keep the default level.
2. Prefer single statements that check and change together.
3. Add `UNIQUE`, `CHECK` and foreign keys. The database enforces them whatever your code does.
4. Use `FOR UPDATE` or a version column for "read, think, write".
5. Use serializable where a rule spans several rows, with retries.

## Lock first, or check afterwards

**Pessimistic locking** takes the row before changing it, with `SELECT ... FOR UPDATE`. Others wait. It suits rows that many people fight over. **Optimistic locking** takes nothing, and checks a version number when saving. If it changed, you start again. It suits rows where clashes are rare, and it's the only sensible choice when a person is editing a form for ten minutes.

```quiz
Q: Two doctors are on call and the rule is "at least one must be". Both go off call at the same moment, and each check sees two on call. What is this?
- A dirty read
* Write skew
- A deadlock
> Each change was valid alone. They touched different rows, so row locks on the updated rows didn't help. Serializable isolation would catch it.
Q: A report transaction stays open for six hours on PostgreSQL. What suffers?
- Nothing, it only reads
* Old row versions can't be cleaned up, so tables swell and slow down
- All writes are blocked
> With MVCC, readers don't block writers, but every version the report might need has to be kept. Run long reports on a replica.
```
