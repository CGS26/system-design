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

## Bulkheads

Ships have walls so one leak doesn't sink them. Give each dependency its own limited pool of connections. Then slow recommendations can't use up the threads that checkout needs.

## Degrade on purpose

Decide in advance what to show when something is missing. No recommendations? Show best-sellers. No reviews? Hide that section. The page still works.

And when there's simply too much traffic, **shed load**: refuse some requests quickly so the rest succeed. Try the [retry storm challenge](/playground?challenge=retry-storm) to feel the difference.

> **Remember:** an overload can outlive its cause. The spike ends, and retries keep the system down. Only cutting traffic breaks the loop.

```quiz
Q: A dependency gets slow but doesn't fail. Why is that often worse than being down?
* Waiting requests hold threads and connections until yours run out
- Slow answers are wrong
- It costs more
> A quick failure frees resources. A slow one ties them up. Timeouts turn the second kind into the first.
```
