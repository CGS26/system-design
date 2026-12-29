---
title: Indexes and storage engines
summary: Why one line of SQL can make a query a thousand times faster, and what it costs.
---
Without an index, finding one row means reading all of them. An index is a sorted copy of some columns that points to the full rows, like the index of a book.

In a table of 10 million rows, a full scan reads 10 million. A B-tree index finds the row in about four steps.

## Rules that cover most cases

- Index what you filter, join and sort by.
- An index on several columns is a **composite index**. In one on `(country, city)`, order matters. It helps `country = 'IN'` and `country = 'IN' AND city = 'Pune'`. It doesn't help `city = 'Pune'` alone.
- Put equality columns first and the range column last.
- If the index holds every column a query needs, the table isn't read at all. That's a **covering index**.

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

## How a B-tree works

Data is kept in **pages**, usually 8 or 16 KB. The top page holds ranges and pointers to pages below, and so on down to **leaves**, which hold the values in order. Each page points to several hundred others, so four levels cover billions of rows.

```text
                [ 500 | 1000 ]
          /           |           \
   [100|300]      [650|800]     [1200|1500]
    /  |  \        /  |  \        /  |  \
  sorted leaves, linked left to right
```

The top levels stay in memory, so a lookup is usually one or two disk reads. Because leaves are linked, a range such as "all orders in March" is one lookup and then a walk sideways.

## Clustered and secondary

In a **clustered** index, the leaves *are* the rows. A table can have one, normally the primary key. MySQL works this way. A **secondary** index holds the indexed columns plus a pointer to the row, so using it takes a second step.

This is why random primary keys hurt in MySQL. New rows land all over the tree, so pages split and little stays in memory. Keys that roughly increase, such as [UUID v7](/learn/time-and-order), avoid it.

## Kinds of index

| Type | Good for |
| --- | --- |
| B-tree | Equality, ranges, sorting. The default |
| Hash | Equality only |
| **Partial** | Only some rows, as in `WHERE status = 'open'`. Small and quick |
| **Expression** | A computed value, as in `lower(email)` |
| Inverted (GIN) | Words, arrays, JSON |
| Spatial (GiST, R-tree) | Points and shapes |
| Bitmap | Columns with few values, in analytics |
| BRIN | Huge tables in natural order, such as logs. Tiny |

## Why the database ignores your index

- The column is wrapped in a function: `WHERE date(created) = …`. Rewrite it as a range.
- Types don't match, so each value has to be converted.
- The query matches a large part of the table. Reading it all in order is cheaper.
- `LIKE '%shoe'` starts with a wildcard.
- The statistics are old. Run `ANALYZE`.

## Reading a query plan

```sql
EXPLAIN ANALYZE SELECT * FROM orders WHERE user_id = 7 ORDER BY created DESC LIMIT 20;
```

Look for three things:

1. **Seq Scan** on a large table, where you expected an index.
2. **Estimated rows far from actual rows.** The planner is guessing badly and may choose the wrong join.
3. **Rows Removed by Filter.** A large number means reading a lot to keep a little.

## The N+1 problem

The slowest "query" is often a loop. Load 50 posts, then load each author separately, and you've made 51 trips. ORMs do this quietly. Use a join, or one `WHERE id IN (…)`.

## What indexes cost

Each one takes disk and memory and slows every write. Look for unused ones now and then and remove them. Build new ones without blocking the table: `CREATE INDEX CONCURRENTLY` in PostgreSQL.

For the machinery underneath, see [storage engines](/learn/storage-engines). For text, see [search](/learn/search).

## Indexing only some rows

A **partial index** covers only rows that match a condition. If 1% of orders are open and you only ever search those, index just them:

```sql
CREATE INDEX open_orders ON orders (created) WHERE status = 'open';
```

It's a hundredth of the size, and changes to closed orders don't touch it.

```quiz
Q: Which index best serves: WHERE user_id = 7 AND created > '2026-01-01' ORDER BY created?
- (created, user_id)
* (user_id, created)
- (user_id) and (created) separately
> Equality first, then range. The matching rows sit together, already in order.
Q: WHERE lower(email) = 'ana@example.com' is slow despite an index on email. Why?
- The index is broken
* The index holds email, not lower(email)
- Text can't be indexed
> The function makes the sorted order useless. Create an index on the expression lower(email).
```
