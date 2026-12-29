---
title: Rate limiting
summary: Protect yourself from bugs, bots and your own success.
---
A rate limiter caps how many requests one caller can make. It stops a broken script from ruining the service for everyone, slows password guessing, and keeps costs predictable.

## The algorithms

```lab rate-limiting
```

**Token bucket** is a sound default. It allows a natural burst, such as a page loading ten things, while holding the long-run rate.

## Limit whom?

By account or API key where you can. By IP address only as a fallback, since a whole office or mobile network can share one. Set tighter limits on expensive calls: search and sign-in deserve lower limits than reading a profile.

## Many servers, one limit

If ten gateways each allow 100 a second, the real limit is 1,000. Two answers:

- **Shared counter.** Keep counts in Redis and update them atomically. Accurate, and adds about a millisecond.
- **Local share.** Give each gateway a tenth of the limit. Instant, and wrong when traffic is uneven.

Decide what happens when the counter store is down. Most services **fail open** and let traffic through, because a broken limiter shouldn't cause an outage. Sign-in endpoints may prefer to fail closed.

## Say no properly

```http
HTTP/1.1 429 Too Many Requests
Retry-After: 12
```

```sim rate-limited
Push the traffic past the limit. Users who get in still get fast answers.
```

A quick refusal is a kindness. Without the gateway, all of these requests would be slow and most would fail.

## Each algorithm in detail

**Token bucket.** A bucket holds up to *B* tokens and refills at *r* a second. Each request takes one. If it's empty, refuse. You only store two numbers per caller, the token count and the last refill time, and work out the refill when a request arrives:

```js
function allow(b, now, rate, burst) {
  b.tokens = Math.min(burst, b.tokens + (now - b.last) * rate);
  b.last = now;
  if (b.tokens < 1) return false;
  b.tokens -= 1;
  return true;
}
```

**Leaky bucket.** Requests join a queue that empties at a steady rate. The output is perfectly smooth, which suits a fragile system behind you. Bursts wait instead of being refused.

**Fixed window.** Count requests per clock minute. One number per caller, but it allows double at the boundary.

**Sliding log.** Store the time of every request and count those in the last minute. Exact, and heavy on memory.

**Sliding window counter.** Keep this minute's count and the last minute's, and blend them. A quarter of the way into this minute: `this + 0.75 × last`. Nearly exact, with two numbers.

| | Memory | Bursts | Accuracy |
| --- | --- | --- | --- |
| Token bucket | Tiny | Allowed, up to B | Good |
| Leaky bucket | Queue | Smoothed | Good |
| Fixed window | Tiny | Double at the edge | Poor |
| Sliding log | Large | No | Exact |
| Sliding counter | Tiny | No | Very good |

## Doing it atomically

"Read the count, add one, write it back" breaks when two gateways do it together. Both read 99, and both allow the 100th request. The store must do it in one step. In Redis that's `INCR` for windows, or a short Lua script for a token bucket.

## Limits in layers

One number is rarely enough:

- 10 a second, to stop bursts
- 10,000 a day, to match the customer's plan
- 5 sign-in attempts a minute for each account *and* for each address
- a limit on requests **at the same time**, for slow endpoints

You can also charge by cost. A cheap read takes 1 token and a big report takes 50. GraphQL APIs nearly always need this, since one query can be a thousand times heavier than another.

## Load shedding isn't rate limiting

A rate limit is about **fairness between callers**, and applies on quiet days too. **Load shedding** is about **survival**: the system is overloaded, so refuse something now, whoever sent it. Shed the least important first, such as background refreshes before checkouts. Good systems have both.

## Helping good clients

Tell them where they stand before they hit the wall:

```http
RateLimit-Limit: 100
RateLimit-Remaining: 12
RateLimit-Reset: 30
```

Publish the limits, provide clients that wait for `Retry-After`, and let customers see their usage. Most over-limit traffic is a mistake, not an attack.

```quiz
Q: The limit is 100 a minute with fixed windows. What's the most a client could send in two seconds?
- 100
* 200
- 3
> 100 in the last second of one minute, and 100 in the first second of the next.
Q: Which algorithm suits protecting an old system that breaks if it gets more than 50 requests a second, even briefly?
- Fixed window
* Leaky bucket
- Token bucket with a burst of 500
> It releases requests at a steady pace. The others let short bursts through.
```
