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

A **version vector** keeps one counter per machine. It can also tell you when two events happened *without knowing of each other*, which is what a conflict is.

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

```quiz
Q: Two servers handle edits to one document, and the later timestamp wins. What can go wrong?
* A newer edit is silently lost if its server's clock is behind
- Nothing, if both use NTP
- Edits are applied twice
> NTP narrows the gap but doesn't remove it. Send one document's edits through one place, or track versions.
```
