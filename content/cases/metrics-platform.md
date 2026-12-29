---
title: Metrics and alerting
ask: Collect half a million measurements a second and wake someone when things go wrong.
level: Advanced
kind: Infrastructure
focus: Time series, streaming
---
## What it must do

- Collect measurements from 10,000 servers
- Draw graphs over an hour or a year
- Check alert rules every few seconds

It has to work best when everything else is failing.

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Points | 10,000 × 500 metrics ÷ 10 seconds | 500,000 a second |
| Raw size | × 16 bytes | 8 MB a second, 690 GB a day |
| Compressed | About 2 bytes a point | 86 GB a day |

Nearly all writes, always for "now", never edited. Reads want a range of time. That pattern deserves its own kind of database.

## The design

```sim metrics-platform
A smaller site. Take the writers down and watch the stream hold everything.
```

The stream in the middle is the safety net. If storage is slow or restarting, points wait instead of vanishing.

## Why it compresses so well

- **Times** are regular. Store the difference between differences, which is nearly always 0, in a single bit.
- **Values** change little. Compare each with the one before and store only the bits that differ.

Facebook's Gorilla paper reported an average of 1.37 bytes a point this way, down from 16. Points are packed into blocks of about two hours. The newest block stays in memory, where most queries look.

## Too many series

Each combination of labels is a separate series: `requests{route="/pay", status="500", server="a7"}`. Add a label holding user IDs and one metric turns into millions. This is **high cardinality**, and it's how most metrics systems die. Limit series per team, reject the excess at the door, and send per-user detail to logs instead.

## Old data

Nobody needs 10-second detail from last spring.

| Age | Keep |
| --- | --- |
| Up to 2 weeks | Every point |
| Up to 3 months | One a minute |
| Beyond | One an hour |

For each period, store minimum, maximum, sum and count. Averages alone hide spikes. And you **can't average percentiles**: store histograms, which can be added together correctly.

## Alerts

- Ask for "above 2% **for 5 minutes**" to ignore brief blips.
- Group related alerts. One broken switch shouldn't send 400 messages.
- "No data" is itself an alert. Silence can mean the server is dead.

## Who watches the watcher?

Run a second, tiny monitor somewhere else that checks this one. Also have it send a constant heartbeat to an outside service, which calls you when the heartbeat *stops*. Never let monitoring depend on the systems it monitors.

## What breaks

- **A huge query.** Someone graphs everything for a year. Cap the points a query may read.
- **Late points.** Accept them for a few minutes, then refuse, because closed blocks are costly to change.

## What we traded

We give up exact history and flexible queries for the ability to swallow everything and answer quickly about now.
