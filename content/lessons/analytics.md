---
title: Analytics and data warehouses
summary: Why reports need a different kind of database, and how data gets there.
---
"What were sales by country last quarter?" can bring a production database to its knees. It reads everything, and your customers wait behind it.

## Two kinds of work

| | Running the business (OLTP) | Understanding it (OLAP) |
| --- | --- | --- |
| Typical query | Get order 901 | Average order by month |
| Rows touched | A few | Millions or billions |
| Columns touched | Most | Two or three of a hundred |
| Writes | Constant, small | Large batches |
| Users | Customers | Analysts, dashboards |
| Must be | Quick and correct | Complete and flexible |

First step: run reports on a read replica. That's enough for many companies for years.

## Column storage

A row store reads a whole row to get at one value. A **column store** keeps each column in its own place:

```text
rows:     [901,IN,4900,paid][902,FR,900,paid][903,IN,1200,new]
columns:  [901,902,903] [IN,FR,IN] [4900,900,1200] [paid,paid,new]
```

For "total by country", it reads two columns of a hundred: 2% of the data. Similar values sit together, so they compress 5 to 10 times. And the CPU can add many values in one instruction, known as **vectorised** execution.

The price is that single-row reads and updates are slow, so you load in batches.

Each block also stores its smallest and largest value. A query for March skips blocks with no March in them. This works only if data is *sorted* by what you filter on, so choose the sort order carefully.

## Star schema

- **Fact** tables hold events: one row per sale, with numbers and keys. Billions of rows.
- **Dimension** tables describe: products, customers, dates. Small.

```sql
SELECT d.month, p.category, sum(f.cents) / 100 AS revenue
FROM sales f JOIN dates d ON f.date_id = d.id JOIN products p ON f.product_id = p.id
WHERE d.year = 2026 GROUP BY 1, 2;
```

Decide first what **one row** in the fact table means, called its **grain**. "One row per order line" is clear. Mixing grains produces totals that are wrong in ways nobody spots.

If a customer moves from Pune to Delhi, should last year's sales move with them? Usually not. A **slowly changing dimension** keeps both versions with dates.

## Warehouse, lake, lakehouse

| | Holds | Strength | Weakness |
| --- | --- | --- | --- |
| **Warehouse** | Clean tables | Fast SQL, trusted | Cost, one vendor's format |
| **Lake** | Files of any kind | Cheap, flexible | Easily becomes a swamp |
| **Lakehouse** | Files, with a table layer | Both, in open formats | Newer, more parts |

The table layer (Iceberg, Delta Lake or Hudi) adds transactions, changes of structure, and "show me the table as it was on Tuesday" to plain files in an [object store](/learn/object-storage).

## Moving data

- **ETL**: extract, transform, load. Clean it, then store it.
- **ELT**: load the raw data first, then transform it in the warehouse. Now more common, because storage is cheap and you can redo a transformation when you find a mistake.

Take data out of production through [change data capture](/learn/event-streams), not nightly `SELECT *`. It's gentler, fresher, and doesn't miss deletions.

Organise in layers: **raw** (exactly as received, never edited), **clean** (types fixed, duplicates gone), **ready** (tables people use). When something looks wrong, you can trace it back.

## Pipelines people can trust

- **Idempotent**: running March 4th again *replaces* March 4th. It doesn't add to it.
- **Partitioned by date**, so one day can be redone alone.
- **Tested**: no missing keys, no duplicates, row count in a normal range.
- **Late data** expected. A phone that was offline sends Tuesday's events on Friday.
- **Lineage** recorded: which reports depend on this column?

A scheduler such as Airflow runs steps in order. See [scheduling jobs](/learn/job-scheduling).

## Real-time analytics

Dashboards inside a product need answers in under a second, for thousands of users, on data seconds old. ClickHouse, Druid and Pinot are built for it. They take in streams, pre-compute totals and spread queries over many machines.

First ask whether anyone acts on it within a minute. Hourly is ten times easier, and often just as useful.

## Pre-computing

A **materialised view** saves a query's result and refreshes it. An **OLAP cube** saves totals for each combination of dimensions. Both make common questions instant. Averages can't be combined from smaller averages, so store the sum and the count.

## Keeping the bill down

Many warehouses charge by data scanned. So filter by partition, name your columns instead of `SELECT *`, stop dashboards that refresh every minute for nobody, and set a limit per query.

```quiz
Q: A query sums one column of a 100-column table with a billion rows. Why is a column store so much faster?
- It has more memory
* It reads only that column, and it compresses well
- It uses an index
> A row store would read all 100 columns to get at one.
Q: A nightly job failed halfway and you run it again. What makes that safe?
* It replaces the whole day's partition
- It appends only new rows
- It runs faster the second time
> Replacing a partition gives the same result however many times you run it.
```
