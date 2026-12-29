---
title: Consistency and CAP
summary: When copies disagree, someone has to decide who is right. Choose before it happens.
---
If data has copies, a write takes time to reach them all. **Consistency** is the promise you make about what readers see meanwhile.

From strongest to weakest:

- **Linearizable.** As if there were one copy. Once a write finishes, everyone sees it.
- **Causal consistency.** If B was a response to A, nobody sees B without A.
- **Read your writes.** You always see your own changes.
- **Eventual.** If writes stop, copies agree in the end.

Stronger promises need more waiting. There's no way round it: to be sure you have the latest, you have to ask.

## CAP

A network will sometimes split so that machines can't reach each other. During a split, a machine that receives a request has two choices.

- **Answer** with what it has, which may be out of date. This is *AP*.
- **Refuse** until it can check. This is *CP*.

That is the whole theorem. "Pick two of three" is a poor summary, because you can't opt out of network failures.

## The everyday version

Splits are rare. A more useful question, known as **PACELC**, covers the rest of the time: with no split, do you favour low latency or strong consistency? You face that on every request.

## Choose per operation

| Operation | Choice | Reason |
| --- | --- | --- |
| Moving money | Refuse if unsure | A wrong balance is worse than an error |
| Adding to a basket | Accept, merge later | A lost sale is worse than a duplicate item |
| Counting likes | Eventual | Nobody can tell |
| Claiming a username | Refuse if unsure | Two owners can't be fixed later |

> **Remember:** ask what the business does when copies disagree. Airlines oversell seats on purpose. They have a process for it.

## Linearizable, by example

Think of a single value, `x`. Ana writes `x = 1` and gets a reply. After that moment, **anyone, anywhere**, who reads must see 1 or something newer. If Ben reads 1 and then Cara reads 0, the system isn't linearizable, even if it fixes itself a moment later.

Don't confuse it with **serializable**. That's about *transactions over many items* behaving as if run one at a time. Linearizable is about *one item* and *real time*. Having both is called **strict serializability**, and it's what people usually imagine a database gives them.

## Promises to a single user

You can often skip global guarantees if each person's own view makes sense. There are four **session guarantees**:

| Guarantee | Without it |
| --- | --- |
| Read your writes | You save, refresh, and your change is missing |
| Monotonic reads | You see a comment, refresh, and it's gone |
| Monotonic writes | Your second edit is applied before your first |
| Writes follow reads | Your reply appears without the message it answers |

These cover most of what users notice, and cost far less than linearizability.

## Bounded staleness

Between "always fresh" and "fresh eventually" is a useful middle: "never more than 5 seconds old". It gives you something to design around, test and put in a contract. A cache with an expiry time is the everyday example.

## What eventual consistency leaves out

"Eventually" has no deadline, and says nothing about *which* value wins. Two further decisions are always hidden inside it:

1. **How long**, normally and on a bad day? Measure it.
2. **What happens to conflicts?** Last write wins, merge, or ask someone? See [resolving conflicts](/learn/conflict-resolution).

## What it costs in time

| Guarantee | Typical write, one region | Across regions |
| --- | --- | --- |
| Eventual | 1 ms | 1 ms, copied later |
| Majority in one region | 2 to 5 ms | |
| Linearizable worldwide | | 50 to 200 ms |

The last row is physics. A majority spread over continents can't answer faster than the trip between them.

## Real systems on the PACELC map

| System | During a split | Otherwise |
| --- | --- | --- |
| Spanner, etcd | Consistency | Consistency |
| Cassandra, by default | Availability | Latency |
| DynamoDB | Availability | Latency, or fresh reads on request |
| PostgreSQL with async replicas | Depends on failover | Latency for replica reads |

Many are adjustable per request, so "is it CP or AP?" often has the answer "which call?".

## Designing with weak consistency

- **Show the user's own change at once** in the interface, and confirm in the background.
- **Say "pending"** when something is.
- **Prefer operations that can be combined.** "Add 5" from two places merges. "Set to 105" doesn't.
- **Apologise and compensate.** Refund the rare double booking. If it happens once in a million orders, that may cost far less than preventing it.

## The strongest promise

**External consistency** adds real time to transactions: if one finished before another began, everybody sees them in that order, anywhere in the world. Spanner offers it by using precise clocks and [waiting out their error](/learn/time-and-order).

```quiz
Q: During a network split, a cash machine lets you withdraw up to a small limit without contacting the bank. What did the bank choose?
* Availability, with the damage capped
- Consistency
- Neither
> It accepts a small risk of an overdraft in order to keep serving people. Limiting the damage is a very common answer.
Q: You post a comment, refresh, and it's missing. A minute later it's back. Which guarantee was absent?
- Durability
* Read your writes
- Atomicity
> The write was safe on the leader, but your refresh read from a replica that was behind.
```
