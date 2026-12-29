---
title: Testing distributed systems
summary: From unit tests to breaking production on purpose, and what each level can and can't tell you.
---
A test tells you about the situation you thought of. Distributed systems fail in the ones you didn't.

## The usual levels

| Level | Checks | Speed | How many |
| --- | --- | --- | --- |
| **Unit** | One piece of logic | Milliseconds | Thousands |
| **Integration** | Your code with a real database or queue | Seconds | Hundreds |
| **Contract** | Two services agree on a format | Seconds | One per pair |
| **End to end** | A whole journey | Minutes | A handful |

Use a *real* database in integration tests, started in a container. A fake one won't have the locking, constraints or odd behaviour that breaks you.

Keep end-to-end tests few: sign up, buy, pay. They're slow, and they break for reasons unrelated to your change. A test that fails at random (**flaky**) is worse than none, because it teaches people to ignore red.

## Contract tests

The orders team calls the stock service. In their tests they record: "for this request, I need these fields back". The stock team's build runs those expectations against their code. If they rename a field, *their* build fails, before release. Both sides stay free to work alone.

## Testing for bad luck

Write tests for these by name:

- The reply is lost after the work was done
- A message arrives twice, or in the wrong order
- A dependency is slow, not down
- The process dies between two steps
- Two requests do the same thing at once
- The clock jumps
- The disk is full

A proxy that adds delay and drops connections, such as **Toxiproxy**, makes the first few easy.

## Property-based tests

Instead of examples, state what must *always* be true and let the tool invent inputs:

> For any series of transfers, the total of all accounts stays the same.

It tries thousands of combinations. When one fails, it shrinks it to the smallest that still fails. These find cases nobody would have written.

## Simulation

If time, network and randomness all pass through your own code, you can run a whole cluster inside one process, with failures injected, from a **seed**. The same seed replays the same disaster exactly. FoundationDB was built this way, and it's a large part of why it's so trusted. This course's [playground](/playground) is deterministic for the same reason.

**Jepsen** takes the opposite route: it runs real databases, cuts the network, and checks whether the history they produced was possible under what they promise. It has found faults in many well-known products. Look up a database there before you trust its claims.

## Proving a design

For the core of something critical, describe the algorithm in a language such as **TLA+** and let a checker explore *every* order of events. Amazon has written about finding serious bugs this way in S3 and DynamoDB, some needing 35 steps to appear. It checks the *idea*, not your code. Use it for a lock or a replication protocol, not for a form.

## Testing in production

Some things exist only there: real data, real scale, real users. Do it safely:

- **Canary** and gradual [rollout](/learn/deployments)
- **Shadow traffic**: copy real requests to the new version and compare
- **Synthetic checks**: a robot customer buys something every minute
- **Feature flags** to switch off quickly

## Chaos engineering

1. **State what normal looks like**, as a number: 200 orders a minute.
2. **Make a guess**: "if we lose one cache node, orders continue".
3. **Break it**, on a small scale, with a stop button ready.
4. **Compare.** If you were wrong, you've found a problem in working hours, not at 3 a.m.
5. **Repeat automatically**, because systems change.

Start in a test environment, with the team watching. Don't start if you already know it will fail. Fix that first.

```sim replication
Your own small chaos test: take the primary down and see who notices.
```

**Game days** test people as well. Announce an exercise, break something, and have the team on call respond with the real tools. You'll learn who has access, which instructions are out of date, and which dashboard is misleading.

## How much is enough?

Match effort to damage. A payment needs every level here. An internal page needs a few unit tests. Coverage percentages show what was *run*, not what was *checked*. A better question: "would we dare to release on Friday if the tests are green?"

```quiz
Q: Your tests use a fake in-memory database and pass. Production has duplicate orders. What did the fake hide?
- Slow queries
* Real concurrency and constraint behaviour
- The network
> Locks, isolation and unique constraints exist only in the real thing. Run integration tests against it.
Q: What comes first in a chaos experiment?
- Turning off a server
* Saying what you expect to happen, and how you'll measure it
- Telling customers
> Without a prediction you can't be proved wrong, so you'd learn nothing.
```
