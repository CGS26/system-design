---
title: Choosing a database
summary: Start relational. Know precisely why you're leaving.
---
The database is the hardest part to change later, so choose for the questions you'll ask of your data, not for fashion.

## Relational first

PostgreSQL and MySQL give you transactions, joins, constraints and decades of tooling. One good machine handles thousands of queries a second and several terabytes. Most products never outgrow that.

## Reasons to add something else

| You notice | Consider |
| --- | --- |
| Lookups by key in the hundreds of thousands a second | Key-value store |
| Writes beyond what one machine can take | Wide-column store, or sharding |
| People searching text | Search index |
| Reports scanning billions of rows | Columnar store |
| Large files | Object store, with the URL in the database |

"NoSQL scales and SQL doesn't" is out of date. What scales is giving up cross-machine joins and transactions. Some databases make you give them up from the start, and others, such as Spanner and CockroachDB, keep them and pay in latency.

## Model for your questions

In a relational database you store each fact once and join as needed. In a key-value or wide-column store you decide the queries first, then store the data in exactly that shape, repeated if necessary.

For "the latest 50 messages in a chat":

```sql
CREATE TABLE messages (
  chat_id  bigint,
  sent_at  timestamptz,
  id       bigint,
  body     text,
  PRIMARY KEY (chat_id, sent_at, id)
);
```

The key puts one chat's messages side by side in time order, so the query reads one short stretch of disk.

> **Remember:** each extra database is another thing to back up, secure, monitor and keep in step. Two is a commitment. Five is a team.

## The families

| Family | Shape of data | Strength | Examples |
| --- | --- | --- | --- |
| Relational | Tables with links | Any question, strict rules | PostgreSQL, MySQL |
| Key-value | A name and a blob | Speed at any size | Redis, DynamoDB |
| Document | Nested JSON | One object in one read | MongoDB, Firestore |
| Wide-column | Rows sorted within a partition | Enormous write volume | Cassandra, Bigtable |
| Graph | Nodes and links | Many hops: friends of friends | Neo4j |
| Time series | Values over time | Compression, time ranges | InfluxDB, TimescaleDB |
| Search | Words to documents | Text and relevance | Elasticsearch, OpenSearch |
| Columnar | Columns stored apart | Totals over billions of rows | ClickHouse, BigQuery |
| Vector | Lists of numbers | "Similar to this" | pgvector, Milvus |
| Distributed SQL | Tables, over many machines | SQL and scale, with higher latency | Spanner, CockroachDB |

[Beyond relational](/learn/nosql) covers how each one works.

## Seven questions to ask

1. What are the five most frequent queries?
2. What must change together?
3. How much data now, and in three years?
4. How many reads and writes a second, at peak?
5. How stale may a read be?
6. Will you need questions you can't predict yet?
7. Who will run it at 3 a.m.?

If the answer to 6 is yes, and it usually is, relational has a large advantage. Question 7 rules out more options than any benchmark.

## PostgreSQL can stretch

Before adding another system, check whether the one you have is enough:

- **JSON columns** with indexes, for flexible fields
- **Full-text search**, good up to millions of documents
- **pgvector**, for similarity search
- **PostGIS**, for maps
- **A jobs table** with `FOR UPDATE SKIP LOCKED`, as a simple queue
- **Partitioned tables**, for large time-ordered data

Each is less capable than a specialist. Having *one* thing to back up is a real advantage.

## Using several

Large systems mix databases, known as **polyglot persistence**. The rule that keeps it sane is that each fact has **one owner**. The others are copies, built from the owner through [change data capture](/learn/event-streams), and can be rebuilt from scratch.

What goes wrong is **dual writes**: code that writes to the database and then to the search index. Sooner or later one fails, and they disagree forever.

## Managed or your own?

Running a database means backups, upgrades, failover, tuning and security patches. A managed service costs more per hour and usually less in total, until you're large enough to employ specialists. Check three things first: how to get your data out, what you can't configure, and what it costs at ten times the size.

## Comparing candidates

Ignore published benchmarks, which are measured on someone else's data. Load your own data at realistic size, run your five queries at your peak rate, then **kill a node while it's running**. The last test tells you the most.

```quiz
Q: A shop needs orders, stock and payments to change together or not at all. What suits it?
* A relational database
- A document store, one document per order
- A search index
> These changes touch several records and must be atomic. That is what relational transactions are for.
Q: Why is writing to the database and then to the search index from app code a problem?
- It's too slow
* If the second write fails, the two disagree and nothing repairs them
- Search indexes are read-only
> This is a dual write. Write once, and feed the index from the database's change log.
```
