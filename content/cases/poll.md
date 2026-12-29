---
title: Live poll
ask: Let a television audience vote and watch the results change, one vote per person.
level: Beginner
kind: Social
focus: Counting, first queue
---
## Words to know

- **Queue**: a waiting line for work that can be done a moment later.
- **Worker**: a program that takes jobs from the queue.
- **Cache**: a fast copy of an answer, kept in memory.

## What it must do

- Show a question with a few choices
- Accept one vote per signed-in person
- Show results that are at most a few seconds old

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Votes | 1M in 10 minutes | 1,700 a second |
| People watching results | 200,000, refreshing every 5 seconds | 40,000 a second |

It's quiet all day and then very busy for ten minutes. The simulation shows one part of that crowd.

## First try, and why it fails

```sql
UPDATE polls SET yes = yes + 1 WHERE id = 5;
```

It's correct, but every vote changes the **same row**. The database lets one change through at a time, so votes stand in a long line. This is called a **hot row**.

## Better: save votes, count later

Give each vote its own row:

```sql
CREATE TABLE votes (
  poll_id bigint, user_id bigint, choice int,
  PRIMARY KEY (poll_id, user_id)
);
```

The primary key does something clever. The same person voting twice on one poll is refused by the database itself, with no extra code.

Every second, one worker counts the votes and puts the totals in a cache. Everyone reads the totals from there.

## The design

```sim poll
Take the workers down for a few seconds, then bring them back. No votes are lost.
```

1. The app puts the vote in a queue and says "thanks".
2. Workers save votes at a steady speed.
3. A counter refreshes the totals in the cache.
4. Viewers read the cache, never the database.

## What breaks

- **A bigger crowd than expected.** The queue gets longer and results lag a little. Nothing falls over.
- **Someone makes fake accounts.** Require a confirmed phone or email, and limit votes from one address.
- **The cache is lost.** Count again from the votes table, which holds the truth.

## What we traded

Results are a second or two late, in exchange for never losing a vote when everyone arrives at once.

```quiz
Q: What stops the same person voting twice?
- The queue
* The primary key on poll and user together
- The cache
> A second row with the same pair can't exist. Rules the database enforces hold even when your code has a bug.
```
