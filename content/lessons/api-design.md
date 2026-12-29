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

`?page=500` makes the database read and throw away 499 pages. Rows also shift while someone is paging, so they see repeats. This is **offset pagination**. **Cursor pagination** avoids both problems:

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

## Status codes that tell the truth

Clients and monitoring act on the code without reading the body. A `200` holding `{"error": …}` looks like success to both.

| Code | When |
| --- | --- |
| 200, 201, 204 | Worked. Created. Worked with nothing to return |
| 202 | Accepted, still being processed |
| 400 | The request is malformed |
| 401 | We don't know who you are |
| 403 | We know, and you may not |
| 404 | It doesn't exist, or you may not know that it does |
| 409 | It conflicts with the current state |
| 422 | Well formed, but the values are invalid |
| 429 | Too many requests |
| 500, 503 | Our fault. Our fault, and try again later |

## Methods and safety

| Method | Changes things? | Safe to repeat? |
| --- | --- | --- |
| GET | No | Yes |
| PUT | Replaces the whole thing | Yes |
| PATCH | Changes some fields | Depends on the change |
| DELETE | Removes | Yes |
| POST | Creates or acts | No, unless you add a key |

## Work that takes a while

Don't hold a connection open for a two-minute export. Reply at once and give the job an address:

```http
POST /exports            → 202 Accepted, Location: /exports/77
GET  /exports/77         → 200 { "status": "running", "progress": 0.4 }
GET  /exports/77         → 200 { "status": "done", "url": "https://…" }
```

The client checks back, or gives you a [webhook](/learn/api-styles) address to call.

## Stopping two people overwriting each other

Return a version with each read, and require it on a write:

```http
GET   /documents/5       → ETag: "v12"
PATCH /documents/5
If-Match: "v12"          → 412 Precondition Failed, if someone saved v13
```

It's the optimistic lock from [transactions](/learn/transactions), carried over HTTP.

## Filtering, sorting and choosing fields

```http
GET /orders?status=open&created_after=2026-01-01&sort=-created&fields=id,total
```

Allow only filters that an index supports, and put a maximum on `limit`. A flexible query language on a public API is an invitation to run your slowest query a thousand times a second.

## Batches

Loading 50 products one call at a time is slow, so offer `GET /products?ids=1,2,3`. For batches of writes, decide what happens when item 7 of 50 fails, and write it down. Either everything is undone, or the reply lists a result for each item. Both are fine. Silence isn't.

## Versioning

| Way | Example | Notes |
| --- | --- | --- |
| In the path | `/v2/orders` | Obvious and easy to route. Most common |
| In a header | `Api-Version: 2026-03-01` | Clean addresses. Easy to forget |
| None, only additions | | Best when you can keep it up |

Clients should ignore fields they don't know, or even *adding* one will break them. When you retire something, announce a date, send a `Deprecation` header, and contact whoever is still calling it.

## Small choices that save pain

- Send times in UTC in ISO 8601: `2026-03-04T10:12:07Z`.
- Send money as whole cents with a currency, never as a decimal fraction.
- Send IDs as strings. JavaScript loses precision above 2⁵³.
- Wrap lists in an object, so you can add paging later.
- Describe the API in **OpenAPI**, and generate documentation and clients from it.
- Put a request ID in every response, so that a complaint can be traced.

## Many at once, and more than one format

A **batch endpoint** accepts up to, say, 100 items in one call. Return a result for *each* item, because some will fail, and set a maximum.

With **content negotiation**, one address serves several formats. The client sends `Accept: text/csv` or `Accept-Language: de`. Add a matching `Vary` header, or a cache will give the German page to everyone.

```quiz
Q: A mobile client's "create order" call times out. What should the API make possible?
- Nothing, the user can check later
* Sending the same request again without creating a second order
- A longer timeout
> A timeout doesn't tell you whether the work happened. An idempotency key makes the retry safe.
Q: Someone is signed in but asks for a record they may not see. Which code fits?
- 401
* 403, or 404 to avoid revealing that it exists
- 500
> 401 means "we don't know who you are". Here we do. Many APIs answer 404 so that attackers can't discover which records exist.
```
