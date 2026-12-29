---
title: Time and ordering
summary: Clocks on different machines disagree. Learn what to use instead.
---
"Which came first?" is easy on one machine and hard on two. Every computer's clock drifts. Even when synchronised, servers can differ by several milliseconds, and a correction can move a clock *backwards*.

So if server A stamps an event 10:00:00.005 and server B stamps another 10:00:00.003, you can't say which came first.

## Use the right clock

- **Wall clock** for showing dates to people.
- **Monotonic clock** for measuring how long something took. It never goes backwards.
- **Neither** for deciding order between machines.

## Logical clocks

A **Lamport clock** is a counter. Add one for each event. Send it with each message. On receiving one, jump to the larger of the two and add one. If A caused B, then A's number is smaller.

The gap between two machines' clocks is **clock skew**, which is why these counters exist.

A **version vector**, a close relative of the **vector clock**, keeps one counter per machine. It can also tell you when two events happened *without knowing of each other*, which is what a conflict is.

## IDs that sort

A single database counter gives perfect order and becomes a bottleneck. These don't need one:

| ID | Made of | Notes |
| --- | --- | --- |
| UUID v4 | Random bits | No order. Scatters inserts across an index |
| UUID v7 | Time, then random bits | Roughly in time order. A good default |
| Snowflake | Time, machine number, counter | 64 bits. Needs machine numbers assigned |

"Roughly" is honest. Two IDs made within the same few milliseconds on different machines may sort the wrong way.

## If you need real order

Send related events through one place: a single database row, or one partition of a log keyed by the thing that needs ordering. You rarely need order across *everything*. You need it within one chat, one account or one order.

## Why clocks drift

A server's clock is a quartz crystal, sensitive to heat. It can gain or lose tens of microseconds each second, which adds up to seconds a day if nobody corrects it. **NTP** asks time servers and adjusts, but it can only guess how long the reply took to arrive. Inside a data centre you can expect a millisecond or so. Over the internet, tens.

Corrections cause trouble of their own. Code that measures a duration with the wall clock can get a **negative** answer.

## "Happened before"

Forget clocks for a moment. We can say A happened before B if:

- they're on the same machine and A came first, or
- A sent a message and B received it, or
- there's a chain of those from A to B.

If none applies, the events are **concurrent**. That doesn't mean at the same instant. It means neither could have known about the other. It's a partial order, and it's all that a distributed system truly knows.

## Lamport clocks, worked through

```text
Server 1:  a(1) ── b(2) ── send(3) ─┐
                                     ▼
Server 2:  c(1) ─────────────── receive(4) ── d(5)
```

`receive` jumps to max(1, 3) + 1 = 4. The rule is one way: if A caused B, then A's number is lower. But a lower number doesn't prove cause. Here `c(1)` and `b(2)` are unrelated.

## Version vectors, worked through

Each copy keeps a count per machine:

| Copy 1 | Copy 2 | Meaning |
| --- | --- | --- |
| `{A:2, B:1}` | `{A:1, B:1}` | Copy 1 is newer |
| `{A:2, B:1}` | `{A:1, B:2}` | **Conflict**: each has something the other lacks |

If every count is at least as large, that copy is newer. If each leads somewhere, the edits were concurrent and need [merging](/learn/conflict-resolution).

## Hybrid clocks and TrueTime

A **hybrid logical clock** joins a wall-clock time and a small counter. Values look like real times, always go forward, and respect cause and effect. CockroachDB and MongoDB use them.

Google's **TrueTime** uses GPS and atomic clocks and returns a *range*: "it's between 10:00:00.003 and 10:00:00.007". Spanner waits out the uncertainty before confirming a write. After that, a later transaction is certain to get a later time. It turns a few milliseconds of waiting into correct order worldwide.

## Snowflake IDs, bit by bit

```text
 1 bit    41 bits                 10 bits     12 bits
 unused   milliseconds since start  machine    counter
```

- 41 bits of milliseconds last about 69 years.
- 10 bits allow 1,024 machines.
- 12 bits allow 4,096 IDs per machine each millisecond.

Two details matter. Machine numbers must be unique, so hand them out from a coordinator. And if the clock goes backwards, the generator has to **wait**, or it will repeat IDs.

Time-based IDs also reveal when something was created, and roughly how many there are. If that's sensitive, show a random ID outside and keep the ordered one inside.

## Time zones and people

- Store moments in UTC. Convert when showing them.
- Store *future* appointments as local time **plus the zone name**. Governments change daylight-saving rules, and "9 a.m. in Paris" should stay 9 a.m.
- Some days have 23 or 25 hours. Never add 86,400 seconds to mean "tomorrow".

```quiz
Q: Two servers handle edits to one document, and the later timestamp wins. What can go wrong?
* A newer edit is silently lost if its server's clock is behind
- Nothing, if both use NTP
- Edits are applied twice
> NTP narrows the gap but doesn't remove it. Send one document's edits through one place, or track versions.
Q: Copy 1 has {A:3, B:1} and copy 2 has {A:2, B:2}. What do you conclude?
- Copy 1 is newer
- Copy 2 is newer
* They were changed without knowing of each other
> Copy 1 leads on A and copy 2 leads on B. Neither contains the other, so it's a conflict.
```
