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

```quiz
Q: A shop needs orders, stock and payments to change together or not at all. What suits it?
* A relational database
- A document store, one document per order
- A search index
> These changes touch several records and must be atomic. That is what relational transactions are for.
```
