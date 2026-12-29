---
title: Surviving failure
summary: Timeouts, retries, circuit breakers, and the outage your own clients cause.
---
At scale something is always broken. Resilient systems keep small failures small.

## Timeouts

A call without a timeout can wait forever, holding a thread. Enough of those and a healthy service stops. Give every remote call a deadline, a little above its normal p99. Pass the remaining time along, so nobody works on an answer that's no longer wanted.

## Retries

A retry fixes a brief glitch and worsens an overload. If three layers each try three times, one request becomes 27.

- Retry only what's safe to repeat.
- Retry at one layer, not all of them.
- Wait longer each time, and add randomness.
- Set a budget, such as "no more than 10% extra calls".

```lab retry-backoff
```

## Circuit breakers

After repeated failures, stop calling. Fail at once, give the other side room to recover, and test it now and then.

- **Closed**: calls go through.
- **Open**: calls fail immediately.
- **Half-open**: a few trial calls decide what's next.

```lab circuit-breaker
```

## Bulkheads

Ships have walls so one leak doesn't sink them. Give each dependency its own limited pool of connections. Then slow recommendations can't use up the threads that checkout needs.

## Degrade on purpose

Decide in advance what to show when something is missing. No recommendations? Show best-sellers. No reviews? Hide that section. The page still works.

And when there's simply too much traffic, **shed load**: refuse some requests quickly so the rest succeed. Try the [retry storm challenge](/playground?challenge=retry-storm) to feel the difference.

> **Remember:** an overload can outlive its cause. The spike ends, and retries keep the system down. Only cutting traffic breaks the loop.

```sim circuit-breaker
Take payments or suggestions down. The shop keeps answering, with less in each answer.
```

## Choosing timeouts

Look at the dependency's real p99 and go a little above. If it's 200 ms, a 500 ms timeout is reasonable, and the common library default of 30 seconds or more isn't.

Set two: a short one for **connecting**, since a healthy machine answers in milliseconds, and a longer one for **the reply**.

**Deadlines** are better than timeouts in a chain, and handing them on is called **deadline propagation**. The first service says "I need this by 10:00:01.500" and passes it on. Every service checks how much is left and gives up when it's gone. gRPC does this for you.

## Backoff with jitter

```js
async function withRetry(call, { tries = 4, base = 100, cap = 5000 } = {}) {
  for (let i = 0; ; i++) {
    try {
      return await call();
    } catch (e) {
      if (i === tries - 1 || !e.temporary) throw e;
      const max = Math.min(cap, base * 2 ** i);
      await sleep(Math.random() * max);   // full jitter
    }
  }
}
```

Without the random part, a thousand clients that failed together retry together, again and again. Spreading them over the whole interval works better than adding a little noise.

## Overload that feeds itself

When one part fails and its load knocks over the next, that's a **cascading failure**. A **metastable failure** is one that stays after its cause has gone:

1. A short spike makes the service slow.
2. Clients time out and retry, so traffic doubles.
3. The service spends its time on requests whose callers have already left.
4. Nothing useful finishes, so everyone retries.

Adding servers slowly often doesn't help. You have to break the loop: refuse most traffic, let the queue empty, then allow traffic back gradually.

Prevent it with retry budgets, short queues, and by dropping requests whose deadline has passed *before* starting on them.

## Shedding load well

- Refuse **early and cheaply**, before signing in or touching the database.
- Give requests a **priority**: checkout, then browsing, then background refreshes.
- Limit requests **in progress**, not only per second. If work gets slower, a rate limit still lets too much in.
- Adaptive limits find the right number by themselves, by watching latency and backing off when it climbs.

## Fallbacks, with care

| Missing | Fall back to |
| --- | --- |
| Recommendations | Best-sellers |
| Live price | Last known price, marked with its age |
| Profile photo | Initials |
| Fraud check | Allow small amounts, hold large ones |

A fallback that's rarely used is rarely tested. If yours calls another database, it may collapse under full traffic the first time it's needed. The safest ones use something you already have in memory.

## Static stability

A **statically stable** system keeps working when the thing that manages it is down. Servers keep their last good configuration when the configuration service is unreachable. You have enough machines *already running* to lose a zone, and don't depend on starting new ones during the failure, when everybody else is trying the same.

## Prove it

Turn things off on purpose. Begin in a test environment, then try it in production, in working hours, with a stop button. Ask "what do we expect to happen?" first. If you're surprised, you found something. This is **chaos engineering**, covered in [testing](/learn/testing).

## Offering less

**Graceful degradation** means serving something reduced in place of an error. No recommendations? Show best sellers. Search down? Let people browse. Decide in advance which parts of each page are essential, and test the reduced version, because it will run on your worst day.

```quiz
Q: A dependency gets slow but doesn't fail. Why is that often worse than being down?
* Waiting requests hold threads and connections until yours run out
- Slow answers are wrong
- It costs more
> A quick failure frees resources. A slow one ties them up. Timeouts turn the second kind into the first.
Q: Traffic returned to normal an hour ago but the service is still failing. What's the way out?
- Wait for it to recover
* Cut most traffic, let queues empty, then let it back gradually
- Raise the timeouts
> Retries are keeping it overloaded. Longer timeouts would hold even more work in progress.
```
