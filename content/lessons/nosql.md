---
title: Beyond relational databases
summary: Key-value, document, wide-column, graph, time series and vector stores, from the inside.
---
"NoSQL" describes what these are not. Each one gives up something general to be very good at something specific.

## Key-value

A giant dictionary. You know the key, you get the value, usually in a few milliseconds at any size.

- **Good for** sessions, baskets, settings, caches, anything with a natural key.
- **Poor for** "find all where…".
- **Examples**: DynamoDB, Redis, RocksDB (inside other databases).

```sim key-value-store
Keys are spread evenly over three nodes, one copy each. Real ones keep three copies.
```

## Document

Values are structured JSON, and the database can look inside: index a field, change one part, query by content.

```json
{ "_id": "901", "customer": { "id": 81, "name": "Ana" },
  "items": [{ "sku": "lamp", "qty": 1, "cents": 4900 }], "status": "paid" }
```

One read returns the whole order, with no joins. The key question is **embed or refer?**

| Embed when | Refer when |
| --- | --- |
| It's always read together | It's read separately |
| It belongs to one parent | It's shared by many |
| The number is small | It can grow without limit |

Order lines: embed. A post's comments: refer, or one popular post exceeds the size limit (16 MB in MongoDB).

"Schemaless" is misleading. The structure still exists, in your code, in every version that ever wrote a document. Use the database's validation rules.

## Wide-column

Data is grouped into **partitions** spread over machines, and sorted *within* each one.

```sql
CREATE TABLE readings (
  sensor_id text, day date, at timestamp, value double,
  PRIMARY KEY ((sensor_id, day), at)
) WITH CLUSTERING ORDER BY (at DESC);
```

The part in double brackets chooses the machine. The rest sets the order. "The latest readings for sensor 7 today" reads one short stretch on one machine. Including `day` stops a partition from growing forever. Keep them under about 100 MB.

Writes are extremely fast, since they [only append](/learn/storage-engines), and there's no leader to fail. You need one table per query, joins don't exist, and heavy deleting causes trouble because of [tombstones](/learn/quorums). Examples: Cassandra, ScyllaDB, Bigtable, HBase.

```sim wide-writes
No primary, so more nodes means more writes.
```

## Graph

Nodes and the links between them, stored so that following a link is quick.

```text
MATCH (me {id: 81})-[:FRIEND]->()-[:FRIEND]->(them)
WHERE NOT (me)-[:FRIEND]->(them)
RETURN them, count(*) ORDER BY count(*) DESC LIMIT 10
```

In SQL each hop is another join. Two hops are fine. Six, or "any number", is where a graph database earns its place: fraud rings, permissions, routes, knowledge. They're hard to split across machines, because links cross any line you draw. If you only need two hops, stay relational.

## Time series

Values with a time, always added at the end, seldom changed. That allows special treatment:

- **Compression** to a byte or two per point, by storing differences
- **Chunks** by time, so old data is dropped in an instant
- **Downsampling**: keep each second for a week and each hour for a year
- Built-in functions for rates, gaps and moving averages

The limit is the number of *different series*, not points. A label such as user ID creates millions. See the [metrics case](/cases/metrics-platform). Examples: Prometheus, InfluxDB, TimescaleDB.

## Vector

Machine learning turns text or images into a list of numbers, an **embedding**, where similar things are close together. A vector database finds the nearest ones.

Comparing with every item is exact and slow. **Approximate** methods find nearly all the right ones far faster:

- **HNSW**: a network of neighbours in layers. Hop closer and closer. Fast, needs a lot of memory.
- **IVF**: group items into clusters and search only the nearest few. Smaller, slightly less accurate.

You tune **recall** (how many of the true nearest you find) against speed. In practice you often filter too ("similar shoes, in stock, under £80"), so check how well a product combines the two. Examples: pgvector, Milvus, Qdrant. [AI systems](/learn/ai-systems) puts this to use.

## Distributed SQL

Also called NewSQL. It looks like PostgreSQL or MySQL, but rows are split into ranges, each kept on three machines with [Raft](/learn/consensus). You get SQL, transactions and growth. You pay with a few milliseconds on each write, more when a transaction touches several ranges, and tables that need keys chosen to avoid hot spots. Examples: Spanner, CockroachDB, TiDB, YugabyteDB.

## Quick guide

| Your question sounds like | Look at |
| --- | --- |
| "Get this thing by its ID" | Key-value |
| "Get this whole object and parts of it" | Document |
| "Append millions, read recent ones by key" | Wide-column |
| "How are these connected?" | Graph |
| "How did this change over time?" | Time series |
| "What's similar to this?" | Vector |
| "Anything else, and I don't know yet" | Relational |

> **Remember:** pick by your access pattern, not by the size you hope to reach.

```quiz
Q: A post can have 200,000 comments. In a document database, where do they go?
- In an array inside the post
* In their own collection, pointing to the post
- In a cache
> An array would grow past the size limit, and each new comment would rewrite a huge document.
Q: In the readings table, why is the day part of the partition key?
- To sort by day
* To stop one sensor's partition from growing forever
- To save space
> Partitions live on one machine. Splitting by day keeps each at a manageable size.
```
