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

```quiz
Q: The limit is 100 a minute with fixed windows. What's the most a client could send in two seconds?
- 100
* 200
- 3
> 100 in the last second of one minute, and 100 in the first second of the next.
```
