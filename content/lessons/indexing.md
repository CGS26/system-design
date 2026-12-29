---
title: Indexes and storage engines
summary: Why one line of SQL can make a query a thousand times faster, and what it costs.
---
Without an index, finding one row means reading all of them. An index is a sorted copy of some columns that points to the full rows, like the index of a book.

In a table of 10 million rows, a full scan reads 10 million. A B-tree index finds the row in about four steps.

## Rules that cover most cases

- Index what you filter, join and sort by.
- In an index on `(country, city)`, order matters. It helps `country = 'IN'` and `country = 'IN' AND city = 'Pune'`. It doesn't help `city = 'Pune'` alone.
- Put equality columns first and the range column last.
- If the index holds every column a query needs, the table isn't read at all. That's a **covering** index.

Each index must be updated on each write, so ten indexes make inserts much slower. Ask the database what it's doing with `EXPLAIN ANALYZE` before you guess.

## Two ways to store data

| | B-tree | LSM tree |
| --- | --- | --- |
| Writes | Update pages in place | Append to memory, write sorted files, merge later |
| Reads | One path down the tree | May check several files |
| Strength | Predictable reads | Very fast writes |
| Found in | PostgreSQL, MySQL | Cassandra, RocksDB |

An LSM tree needs a quick way to skip files that can't contain a key. It uses a Bloom filter, which can say "definitely not here" using about ten bits per key.

```lab bloom-filter
```

## Searching text

`LIKE '%shoes%'` can't use an ordinary index. A search engine keeps an **inverted index**: for each word, the list of documents containing it. Keep the database as the source of truth and feed the search index from its changes.

```quiz
Q: Which index best serves: WHERE user_id = 7 AND created > '2026-01-01' ORDER BY created?
- (created, user_id)
* (user_id, created)
- (user_id) and (created) separately
> Equality first, then range. The matching rows sit together, already in order.
```
