---
title: Consistency and CAP
summary: When copies disagree, someone has to decide who is right. Choose before it happens.
---
If data has copies, a write takes time to reach them all. **Consistency** is the promise you make about what readers see meanwhile.

From strongest to weakest:

- **Linearizable.** As if there were one copy. Once a write finishes, everyone sees it.
- **Causal.** If B was a response to A, nobody sees B without A.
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

```quiz
Q: During a network split, a cash machine lets you withdraw up to a small limit without contacting the bank. What did the bank choose?
* Availability, with the damage capped
- Consistency
- Neither
> It accepts a small risk of an overdraft in order to keep serving people. Limiting the damage is a very common answer.
```
