---
title: Distributed rate limiter
ask: Enforce one limit per customer across dozens of servers, adding almost no delay.
level: Good first case
preset: rate-limited
focus: Shared state, failure modes
---
## What it must do

- Allow each customer N requests a minute, depending on their plan
- Apply it across every API server together
- Tell clients when they may try again

It must add less than 2 ms, and if the limiter fails the API has to keep working.

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Checks | One for each API request | 100,000 a second |
| Memory | 1M active customers × 100 bytes | 100 MB |

Tiny data, constant updates. One in-memory store could almost do it, and two or three do it comfortably.

## The design

```sim rate-limited
Raise the traffic well beyond the limit. The servers behind it stay calm.
```

The check belongs in the gateway, before any expensive work.

## Choosing an algorithm

Compare them on the same traffic:

```lab rate-limiting
```

**Token bucket** suits an API. It stores two numbers per customer, allows a short burst and holds the long-run rate.

## Doing it atomically

Read, calculate, write. If two gateways do that at once, both read "1 token left" and both let a request in. Make it a single step, with a script that runs inside Redis:

```lua
local b = redis.call('HMGET', KEYS[1], 'tokens', 'at')
local rate, size = tonumber(ARGV[1]), tonumber(ARGV[2])
local t = redis.call('TIME')
local now = tonumber(t[1]) + tonumber(t[2]) / 1e6
local tokens = math.min(size, (tonumber(b[1]) or size) + (now - (tonumber(b[2]) or now)) * rate)
local ok = tokens >= 1
if ok then tokens = tokens - 1 end
redis.call('HSET', KEYS[1], 'tokens', tokens, 'at', now)
redis.call('EXPIRE', KEYS[1], math.ceil(size / rate) * 2)
return { ok and 1 or 0, tostring(tokens) }
```

It uses the store's clock, not the gateways', so differing clocks don't matter.

## Making it faster

A round trip for each request is usually fine inside one data centre. If not, let each gateway **borrow tokens in batches** of 20 and spend them locally. You make far fewer calls, and the limit can be off by up to a batch per gateway. For protecting a service, that's fine. For billing, count separately.

## When the store is down

- **Fail open**: allow everything. Right for most APIs.
- **Fail closed**: refuse everything. Right for sign-in attempts.
- **Fall back**: each gateway enforces a rough local share. The best choice, and worth the few extra lines.

Set a very short timeout, about 5 ms, so a slow store never slows the API.

## Tell the client

```http
HTTP/1.1 429 Too Many Requests
Retry-After: 12
RateLimit-Limit: 100
RateLimit-Remaining: 0
```

Send the remaining count on successful replies too, so good clients can slow down before they hit the limit.

## What breaks

- **One enormous customer** makes a hot key. Borrowing in batches fixes it.
- **Several regions.** Give each region its own share. Syncing across an ocean on each request would cost more than it protects.
- **Wrong limits.** Start in a mode that only logs what it *would* block. Look at the results, then switch it on.

## What we traded

We accept a limit that's occasionally off by a few requests, to keep it fast and never cause an outage of our own.
