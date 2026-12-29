---
title: URL shortener
ask: Turn long links into short ones and redirect people quickly, billions of times a month.
level: Good first case
preset: url-shortener
focus: Unique IDs, caching
---
## What it must do

- Create a short link for a long one
- Redirect anyone who opens it
- Count clicks

Redirects should take under 50 ms, and an existing link must keep working even if creating new ones is broken. Editing links, user accounts and spam checks can wait.

## The numbers

Say 100 million new links a month and 100 reads for each.

| Quantity | Working | Result |
| --- | --- | --- |
| New links | 100M ÷ 2.6M seconds | 40 a second |
| Redirects | 40 × 100, × 3 for peak | 12,000 a second |
| Stored in 5 years | 6 billion × 500 bytes | 3 TB |

Heavily read, small in size. The simulation below runs above this estimate to leave room for a viral link.

## Interface and data

```http
POST /links      { "url": "https://…" }  → 201 { "code": "aZ3kP9q" }
GET  /aZ3kP9q    → 302 Location: https://…
```

One table is enough: `links(code primary key, url, owner, created, expires)`. Every read is a lookup by key.

## The design

```sim url-shortener
Take the cache down at full traffic, then compare with half the traffic.
```

A redirect checks the cache, then a replica. Links almost never change, so they cache perfectly.

## Making the code

Seven characters from a–z, A–Z and 0–9 give 62⁷, about 3.5 trillion codes.

| Method | Good | Bad |
| --- | --- | --- |
| Hash the URL and cut it short | Same URL, same code | Collisions must be handled |
| Random code, insert, retry on conflict | Simple, hard to guess | An extra try now and then |
| Counter written in base 62 | Never collides | Guessable, needs a shared counter |

**Pick random.** With 6 billion of 3.5 trillion codes used, a new one collides about once in 600 tries, and the primary key catches it. If you prefer a counter, hand each server a block of 10,000 numbers so they rarely need to coordinate, and scramble the result.

## 301 or 302?

A 301 is permanent, so browsers remember it and stop asking you. That's less load and no click counts. A 302 sends every click through you. Since counting is a requirement, use 302.

## Counting clicks

Don't update a row on each redirect: a viral link would have every server fighting over one row. Send each click to a stream and add them up in batches. Counts lag by a few seconds and redirects stay fast.

## What breaks

- **Cache lost.** The replica takes every read. Run several cache nodes, and know your limit.
- **Primary lost.** Redirects carry on. Only new links fail, which matches our priority.
- **Abuse.** Short links hide bad destinations. Rate limit creation and check URLs against a blocklist.

## What we traded

We accept slightly late click counts for fast redirects, and pay for more traffic by using 302 in return for knowing about every click.
