---
title: REST, gRPC, GraphQL and webhooks
summary: Four ways for programs to talk, how data is packed, and when each is the right one.
---
[Designing an API](/learn/api-design) covered good REST. Here are the alternatives, and how to choose between them.

## REST

Things have addresses, and standard methods act on them. It works with every language, browser and cache, and you can try it with `curl`.

Its weaknesses are fixed response shapes. You may get too much (**over-fetching**), or need five calls to fill one screen (**under-fetching**).

## RPC and gRPC

**Remote procedure call** makes a network call look like a function call: `orders.Create(…)`. **gRPC** is the common modern form. You describe the service once, and tools write the client and server code:

```proto
service Orders {
  rpc Get (GetOrder) returns (Order);
  rpc Watch (WatchOrders) returns (stream Order);
}
message GetOrder { string id = 1; }
message Order { string id = 1; int64 total_cents = 2; string status = 3; }
```

Messages are compact and typed, travel over HTTP/2, and can stream in both directions. Deadlines and cancelling are built in. Browsers can't speak it directly, and you can't read it by eye. It's excellent *between your own services*.

## GraphQL

The client says exactly what it wants, across several kinds of thing, in one call:

```graphql
query {
  user(id: "81") {
    name
    orders(last: 3) { total items { product { name } } }
  }
}
```

It suits many different screens over richly connected data. Costs to plan for:

- **N+1 queries.** Each product may trigger its own lookup. Collect them and fetch once, using a **data loader**.
- **Expensive queries.** A client can ask for something enormous. Limit depth and cost, or allow only queries registered in advance.
- **Caching.** Everything is a POST to one address, so ordinary HTTP caching doesn't work.
- **Permissions** must be checked for each field.

## Webhooks

The other three wait to be asked. A **webhook** is the server calling *you* when something happens.

If you **receive** them:

- Check the signature before believing anything.
- Reply `200` at once, and do the work from a queue.
- Expect repeats and the wrong order. Use the event's ID and version.
- Now and then, ask the API directly, in case one was missed.

If you **send** them:

- Sign the body along with a timestamp, so an old one can't be replayed.
- Retry for a day or more, waiting longer each time.
- Give customers a log and a "send again" button.
- Stop calling addresses that have failed for days.
- Never call internal addresses. See SSRF in [security](/learn/security).

## Choosing

| Situation | Choose |
| --- | --- |
| Public API for unknown developers | REST |
| Between your own services | gRPC, or REST if simpler |
| Many clients with different screens | GraphQL |
| Telling others when something happens | Webhooks |
| Live updates to a browser | [Server-sent events or WebSockets](/learn/realtime) |
| Sender shouldn't wait | A [queue](/learn/queues) |

Mixing is normal: REST outside, gRPC inside, webhooks to partners.

## Packing data: serialisation

Before sending, data must become bytes.

| Format | Readable | Size | Needs a schema | Use |
| --- | --- | --- | --- | --- |
| JSON | Yes | Large | No | Public APIs |
| Protobuf | No | Small | Yes | gRPC, storage |
| Avro | No | Smallest | Yes, sent separately | Event streams |
| MessagePack | No | Medium | No | A smaller JSON |
| Parquet | No | Tiny, by column | Yes | Analytics files |

JSON's weak points are numbers (no large integers), no dates, and no binary data. At high volume, *parsing* it can take more CPU than your own logic. Until then, being able to read it is worth more.

## Changing formats safely

Old and new programs will run together, so ask two questions:

- **Backward compatible**: can new code read old data?
- **Forward compatible**: can old code read new data?

Protobuf manages both, because fields are known by *number* and unknown numbers are skipped. The rules are:

1. Add fields only as optional.
2. Never change a field's number or type.
3. Never reuse the number of a deleted field. Mark it `reserved`.

The same discipline helps with JSON, though nothing enforces it for you.

```quiz
Q: A payment provider's webhook arrives twice. What's the right handling?
- Process both
* Recognise the event ID and ignore the second
- Return an error so they stop
> At-least-once delivery is normal. An error would make them retry even more.
Q: In Protobuf, you delete field 4 and later add a new field with number 4. What's the risk?
* Old data or old programs will read it with the old meaning
- The file won't compile
- Nothing
> The number is the field's identity. Reserve deleted numbers forever.
```
