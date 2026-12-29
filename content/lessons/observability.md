---
title: Observability
summary: How to find out what's wrong before a customer tells you.
---
You can't fix what you can't see. Three kinds of data answer three questions.

| | Answers | Cost |
| --- | --- | --- |
| **Metrics** | Is something wrong? | Cheap. Numbers over time |
| **Traces** | Where is it wrong? | Moderate. One request's path through services |
| **Logs** | Why is it wrong? | Expensive in volume. Full detail |

Work from the top down. A graph shows errors rising, a trace shows they come from one service, and its logs show the reason.

## Four signals for every service

1. **Latency**, as percentiles, with failures counted separately
2. **Traffic**, in requests per second
3. **Errors**, as a share of requests
4. **Saturation**: how full is the tightest resource?

Google's engineers call these the **golden signals**.

## Logs a machine can read

This is **structured logging**: fields, not sentences.

```json
{"time":"2026-03-04T10:12:07Z","level":"error","trace":"a41f","route":"/pay","user":"u_81","ms":3021,"error":"provider_timeout"}
```

Give every request an ID at the edge and pass it everywhere. Then you can collect everything about one failed payment in a single search. Never log passwords, tokens or card numbers.

Watch out for metric labels with endless values, known as **high cardinality**. Labelling by user ID creates one time series per user, and a large bill.

## Alerts people trust

Alert on what users feel, not on causes. "Checkout errors above 2% for five minutes" is worth waking someone. "CPU at 85%" isn't, because it may be perfectly fine.

Each alert should be urgent, need a person and link to instructions. If people learn to ignore alerts, you have none.

A good approach is to alert on how fast the [error budget](/learn/availability) is being spent. A fast burn wakes someone. A slow one becomes a ticket.

## Metrics in practice

| Type | Example | Use |
| --- | --- | --- |
| **Counter** | Requests served | Only goes up. Look at its rate |
| **Gauge** | Memory used, queue length | Goes up and down |
| **Histogram** | Request times | Counts per range, so percentiles can be combined |

Two checklists cover most dashboards. The **RED method** is for services: rate, errors, duration. The **USE method** is for resources such as disks and pools: utilisation, saturation, errors.

## Reading a trace

Following one request through every service is **distributed tracing**.

```text
GET /checkout                              ████████████████████ 820 ms
  auth.verify                              █                     25 ms
  cart.load                                 ██                   60 ms
  payment.charge                              ██████████████    610 ms
    provider.http                              █████████████    590 ms
  email.queue                                              █     15 ms
```

Each bar is a **span** with a start, an end and a parent. Here, 590 of 820 ms is somebody else's server. Also look for gaps (time nobody recorded) and staircases (calls in sequence that could be parallel).

The trace ID travels between services in a header, `traceparent`. Pass it through queues as well, or the trace stops there. **OpenTelemetry** is the standard library for all of this and works with most vendors.

## Sampling

Keeping every trace is expensive. **Head sampling** decides at the start, such as 1% of requests. It's cheap, and misses rare errors. **Tail sampling** decides at the end and keeps all the slow and failed ones plus a few normal ones. It costs more to run and is far more useful.

## Logs without regret

- Use structured fields, not sentences.
- Write one rich line per request with everything about it, instead of twenty thin ones.
- Use levels with meaning: *error* means someone should look.
- Keep recent logs searchable and move old ones to cheap storage.
- Remove personal data before it's written. Deleting it later is very hard.

## Burn rate alerts

With a 99.9% target over 30 days you may fail 0.1%. **Burn rate** is how fast you're using that up. A rate of 1 uses exactly the budget in 30 days.

| Burn rate | Budget gone in | Action |
| --- | --- | --- |
| 14.4 | 2 days | Wake someone. 2% is spent each hour |
| 6 | 5 days | Wake someone, over a longer window |
| 1 | 30 days | Open a ticket |

Check a long window *and* a short one together. The long one avoids noise, and the short one stops the alert soon after you've fixed the problem.

## Seeing it as the user does

- **Synthetic checks** run a script every minute from several countries: sign in, search, buy. They catch problems at 4 a.m. when nobody is around.
- **Real user monitoring** measures actual browsers, including the slow phone on a train.

Your servers can all be healthy while a broken script stops anyone from paying. Only these two will tell you. Also watch one **business number**, such as orders a minute. If it halves, something is wrong, whatever the other graphs say.

## Profiling

When a trace says "it's this service" but not why, a **profiler** shows which functions use the time. A **flame graph** draws it: wide bars are where time goes. Continuous profiling keeps a small sample running in production, so the evidence already exists when you need it.

```quiz
Q: Users report slow checkouts. Every service's average latency looks normal. What do you look at next?
- CPU graphs
* p99 latency, then traces of the slow requests
- All the logs from today
> Averages hide tails. Percentiles confirm the problem, and traces show which hop is responsible.
Q: Why keep request times as a histogram instead of storing each server's p99?
- Histograms are prettier
* Histograms from many servers can be added together, and percentiles can't
- p99 is hard to compute
> Averaging percentiles gives a number that means nothing. Sum the buckets, then compute the percentile.
```
