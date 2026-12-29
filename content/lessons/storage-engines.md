---
title: Inside a database
summary: Pages, logs, B-trees, LSM trees and query planning. What happens between your SQL and the disk.
---
You can use a database for years without knowing this. You can't tune one, or choose well between two, without it.

## The parts

1. **Parser** turns SQL into a tree.
2. **Planner** picks the cheapest way to run it.
3. **Executor** runs the plan.
4. **Buffer pool** keeps pages in memory.
5. **Storage engine** reads and writes them.
6. **Log** makes it survive a crash.

## Pages and the buffer pool

A disk is read in blocks, so databases work in **pages** of 4 to 16 KB. To read one 200-byte row, the whole page is loaded.

Pages stay in the **buffer pool**. A changed page is called **dirty**, and is written back later. If your working set fits in memory, reads almost never touch the disk. When it stops fitting, speed falls off a cliff, not a slope. Watch the buffer hit ratio: a healthy busy database is above 99%.

## The write-ahead log

Writing changed pages to random places on disk for each commit would be slow. Instead:

1. Describe the change in the **log**, at its end.
2. Force the log to disk. Now the change is durable.
3. Tell the client "done".
4. Write the pages later, in bulk. This is a **checkpoint**.

After a crash, replay the log from the last checkpoint. The same log feeds replicas, point-in-time recovery and [change data capture](/learn/event-streams). It may be the most useful idea in databases.

## B-tree engines

Data lives in a sorted tree of pages, changed in place. If a page is full, it splits in two.

- A read takes one path: 3 or 4 pages, mostly in memory.
- A write may load a page, change it, log it, and write it back later. Changing 100 bytes can rewrite 8 KB. This is **write amplification**.

## LSM engines

Never change anything in place:

1. Write to the log and to a sorted table in memory, the **memtable**.
2. When full, write it out as a sorted, unchangeable file, an **SSTable**.
3. **Compact** in the background: merge files, dropping old versions and deleted keys.

Reading checks the memtable, then files from newest to oldest. A [Bloom filter](/learn/probabilistic) per file skips those without the key, and a small index finds the right block.

| | B-tree | LSM |
| --- | --- | --- |
| Writes per second | Good | Excellent |
| Point reads | Excellent | Good |
| Range reads | Excellent | Fair, must merge files |
| Space | Pages part empty | Compact, plus old versions |
| Surprises | Page splits, vacuum | Compaction using disk at bad moments |

**Compaction** has two main styles. **Size-tiered** merges files of similar size, which is cheap to write and uses more space. **Levelled** keeps tidy levels, which is better for reads and rewrites data more often.

You can't have cheap reads, cheap writes and small size together. Pick two. This is the **RUM** trade: read, update, memory.

```lab lsm-tree
```

## Rows or columns

A **row store** keeps all of a row together: good for "show order 901". A **column store** keeps each column together: good for "average price of 2 billion orders", since it reads one column and similar values compress very well. [Analytics](/learn/analytics) covers these.

## How joins run

| Method | How | Best when |
| --- | --- | --- |
| **Nested loop** | For each row on the left, look up the right | Few rows on the left, index on the right |
| **Hash join** | Build a table in memory from the smaller, scan the larger | Large sets, equality |
| **Merge join** | Walk two sorted lists together | Both already sorted |

The planner chooses using **statistics** about your data. If it thinks 10 rows match and really it's 10 million, it picks a nested loop and your query takes an hour. When a query suddenly slows down without a code change, suspect a changed plan. Refresh the statistics first.

## MVCC and cleaning up

Updating a row writes a new version and keeps the old for transactions still reading it. PostgreSQL keeps old versions in the table, and **vacuum** removes them. MySQL keeps them in a separate undo area. In both, one forgotten open transaction stops cleaning, and everything slows down.

## Who manages memory?

Data sits in pages, and pages in use should be in memory. Someone must decide which to keep.

- **The database does it.** It keeps its own *buffer pool*, knows which pages matter, and controls exactly when changes reach the disk. PostgreSQL, MySQL and most others work this way.
- **The operating system does it.** With a *memory-mapped file*, the file looks like ordinary memory and pages load when touched. It's far less code, and works well when data is mostly read.

The second has a catch. Touching a page that isn't loaded stops the thread without warning, and you no longer choose when things are written. That's why databases that take many writes usually manage their own memory.

## Useful settings to know

- **Memory for the buffer pool**: the most important one. Often 25% of memory in PostgreSQL, and 70% or so in MySQL.
- **Flush on commit**: turning it off is fast, and loses recent commits in a crash.
- **Connections**: each costs memory. Use a pooler.
- **Work memory**: for sorting and hashing. Too little spills to disk. Too much, times many connections, runs out.

> **Remember:** memory hides everything until it doesn't. Test with data larger than memory.

```quiz
Q: Why does committing need only one disk write, even if a transaction changed 50 pages?
* Only the log has to reach disk. The pages follow later
- Pages are never written
- The replica does it
> The log has enough to redo the change after a crash, and appending is quick.
Q: You take in 200,000 sensor readings a second and mostly read recent ones. Which engine fits?
- B-tree
* LSM
- Either, equally
> Appending and merging suits very heavy writes, and recent data is still in memory.
```
