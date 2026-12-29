---
title: Designing an API
summary: Calls that are easy to use, safe to repeat and possible to change later.
---
An API is a promise. Once others depend on it, every mistake is permanent, so spend time here.

## Pick a style

| Style | Use it for |
| --- | --- |
| REST | Public APIs and most web apps |
| gRPC | Calls between your own services |
| GraphQL | Many clients that need different shapes of the same data |

## Name things, not actions

```http
GET    /orders?status=open&limit=20
POST   /orders
GET    /orders/8841
PATCH  /orders/8841
POST   /orders/8841/refunds
```

`GET` must never change anything, because browsers, crawlers and caches will repeat it freely.

## Paging

`?page=500` makes the database read and throw away 499 pages. Rows also shift while someone is paging, so they see repeats. A **cursor** avoids both:

```json
{ "items": [], "next": "eyJjcmVhdGVkIjoiMjAyNi0wMS0wNCJ9" }
```

The cursor encodes the last item seen, and the query becomes `WHERE (created, id) < (?, ?) ORDER BY created DESC, id DESC LIMIT 20`. With an index, page 500 costs the same as page 1.

## Errors that help

Return the right status code, a stable machine-readable code and a sentence for a person:

```json
{ "error": { "code": "card_declined", "message": "The card was declined. Try another card." } }
```

Add an [idempotency key](/learn/idempotency) to anything that creates or charges, so clients can retry safely.

## Changing it later

Adding a field is safe. Removing one, renaming one or changing its meaning isn't. When you must break something, publish a new version, run both, and measure who still uses the old one before you switch it off.

```quiz
Q: A mobile client's "create order" call times out. What should the API make possible?
- Nothing, the user can check later
* Sending the same request again without creating a second order
- A longer timeout
> A timeout doesn't tell you whether the work happened. An idempotency key makes the retry safe.
```
