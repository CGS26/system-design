---
title: Scheduled jobs and workflows
summary: Running things later, regularly, or in many steps, without losing or repeating them.
---
Every product collects jobs: nightly reports, reminder emails, monthly invoices, a ten-step sign-up. On one server, `cron` does it. Then you add a second server.

## Why cron stops working

- Two servers with the same crontab run everything twice.
- One server with the crontab is a single point of failure.
- If it's down at 2 a.m., the job is missed, and nobody hears about it.
- A job that takes 70 minutes and runs hourly overlaps itself.

## Separate deciding from doing

```text
scheduler ──► queue ──► many workers ──► results
(one leader)          (as many as needed)
```

The scheduler only decides *what is due* and puts it on a [queue](/learn/queues). Workers do it. The scheduler runs as two or three copies with [one leader](/learn/membership), which is easy because it does so little.

```sim nightly-jobs
Watch a batch land in the queue and drain while users carry on.
```

## A jobs table

You can go a long way with your existing database:

```sql
CREATE TABLE jobs (
  id bigint PRIMARY KEY, kind text, payload jsonb,
  run_at timestamptz, attempts int DEFAULT 0, locked_until timestamptz,
  dedupe_key text UNIQUE
);

UPDATE jobs SET locked_until = now() + interval '5 minutes', attempts = attempts + 1
WHERE id = (
  SELECT id FROM jobs
  WHERE run_at <= now() AND (locked_until IS NULL OR locked_until < now())
  ORDER BY run_at LIMIT 1 FOR UPDATE SKIP LOCKED
) RETURNING *;
```

Workers never take the same row, a crashed worker's job comes back after 5 minutes, and `dedupe_key` (such as `invoice/81/2026-03`) prevents doubles. This handles hundreds of jobs a second.

## Millions of timers

"Remind me in 3 days", times 50 million. Checking them all each second is hopeless.

- **An index on `run_at`** and a query for the next minute. Good for a long way.
- **Split by time**: a table or list for each hour. Load the coming hour into memory.
- **A timing wheel**: a ring of slots, one per second. A timer goes into its slot, and a hand moves round. Adding one is instant. Longer times use a second, slower wheel, like the hands of a clock.
- **A sorted set** in Redis, with the time as the score.

Everyone chooses 9:00. **Spread** the load by adding a random few minutes unless the exact time matters.

## What each job should have

1. **Idempotence.** It *will* run twice someday.
2. **A time limit**, and a **heartbeat** for long ones.
3. **Retries** with growing gaps, and a place for those that keep failing.
4. **A rule for overlap**: skip, wait, or run together.
5. **A rule for missed runs**: catch up on all of them, only the latest, or none.
6. **An alert when it *doesn't* run.** Failures make noise. Absence doesn't. Have each job report in, and alert on silence.

Time zones matter too. A job at 2:30 a.m. local time runs twice on one day in autumn and not at all on one in spring. Use UTC unless people expect local time.

## Large jobs

Don't loop over a million customers in one job. One failure at number 700,000 and you start again. **Fan out**: one job creates a thousand, each handling a thousand customers. They run in parallel and retry on their own. To know when all are finished, count down, or check for any still open.

## Workflows

"Sign up a business: create the account, check documents, wait for approval (maybe days), charge the card, set up the service, send a welcome."

As a chain of queue messages, nobody can see where a customer is stuck. A **workflow engine** keeps the state:

| Style | Examples | Good for |
| --- | --- | --- |
| Tasks with dependencies (DAG) | Airflow, Dagster | Data pipelines on a schedule |
| State machine in configuration | AWS Step Functions | Connecting cloud services |
| Durable code | Temporal, Restate | Long business processes |

**Durable execution** is worth understanding. You write ordinary code, including `sleep(3 days)`. The engine records the result of every step. If the worker dies, another replays the code, takes finished steps from the record, and continues at exactly that point. The replay must take the same path every time, so clocks, random numbers and network calls belong inside recorded steps.

It's also the easiest way to build a [saga](/learn/distributed-transactions).

## Scheduling work onto machines

A related problem: many jobs, limited machines. **Bin packing** fits jobs in tightly to save money. **Spreading** separates copies for safety. **Fair sharing** stops one team from using everything, and **priorities** let urgent work push out the rest. [Containers](/learn/containers) shows how Kubernetes does it.

```quiz
Q: The nightly backup job silently stopped running three weeks ago. What would have caught it?
- An alert on job errors
* An alert when no success has been reported for a day
- A faster server
> A job that never starts produces no errors. Watch for missing successes.
Q: A job emails 500,000 customers in a loop and crashes halfway. What's the better design?
- A bigger server
* Many small jobs, each with a key for customer and campaign
- Retry the loop from the start
> Small idempotent pieces retry on their own, and nobody receives the message twice.
```
