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

## Logs a machine can read

```json
{"time":"2026-03-04T10:12:07Z","level":"error","trace":"a41f","route":"/pay","user":"u_81","ms":3021,"error":"provider_timeout"}
```

Give every request an ID at the edge and pass it everywhere. Then you can collect everything about one failed payment in a single search. Never log passwords, tokens or card numbers.

Watch out for metric labels with endless values. Labelling by user ID creates one time series per user, and a large bill.

## Alerts people trust

Alert on what users feel, not on causes. "Checkout errors above 2% for five minutes" is worth waking someone. "CPU at 85%" isn't, because it may be perfectly fine.

Each alert should be urgent, need a person and link to instructions. If people learn to ignore alerts, you have none.

A good approach is to alert on how fast the [error budget](/learn/availability) is being spent. A fast burn wakes someone. A slow one becomes a ticket.

```quiz
Q: Users report slow checkouts. Every service's average latency looks normal. What do you look at next?
- CPU graphs
* p99 latency, then traces of the slow requests
- All the logs from today
> Averages hide tails. Percentiles confirm the problem, and traces show which hop is responsible.
```
