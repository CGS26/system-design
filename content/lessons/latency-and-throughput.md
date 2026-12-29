---
title: Latency and throughput
summary: Why averages mislead, why queues appear before you run out of capacity, and one law that ties it together.
---
**Latency** is how long one request takes. **Throughput** is how many finish each second. A motorway can move a huge number of cars and still take two hours to drive.

## Use percentiles

If 99 requests take 10 ms and one takes 5 seconds, the average is 60 ms, which describes nobody. Percentiles do better.

- **p50**: half of requests are faster than this. The typical experience.
- **p99**: one in a hundred is slower. This is your heavy users' bad day.

Tails matter more as you grow. If a page makes 100 calls and each has a 1% chance of being slow, 63% of pages hit at least one slow call.

## Little's law

> Requests in flight = arrival rate × time each one takes

At 1,000 requests a second and 200 ms each, 200 are being handled at any moment. If your server has 100 threads, half of them are waiting. If a dependency slows to 2 seconds, you suddenly need 2,000. That is how one slow service takes down a healthy one.

## Queues appear early

Requests don't arrive evenly, so some wait even when there's spare capacity on average. For a single worker, waiting grows like this:

| Busy | Wait, compared with the work itself |
| --- | --- |
| 50% | 1× |
| 80% | 4× |
| 90% | 9× |
| 95% | 19× |
| 99% | 99× |

Push the traffic towards the limit and watch the slowest 1% react well before errors appear.

```sim load-balanced
Creep up on the limit slowly. Latency warns you first.
```

> **Remember:** plan to run at around 60 to 70% busy. The spare capacity isn't waste. It's what keeps you fast.

```lab queueing
```

## Where latency comes from

Every request's time is the sum of four things:

1. **Travel**: distance over the network
2. **Transmission**: size divided by bandwidth
3. **Waiting**: queues in front of a busy resource
4. **Work**: the processing itself

They have different cures. Move closer, send less, add capacity, or improve the code. If you fix the wrong one, nothing changes.

## Numbers worth knowing

| Operation | Time |
| --- | --- |
| Read from main memory | 100 ns |
| Random read from an SSD | 100 µs |
| Round trip inside a data centre | 0.5 ms |
| Round trip between nearby zones | 1 to 2 ms |
| Round trip across an ocean and back | 150 ms |

A thousand memory reads cost the same as one SSD read. The [cheat sheet](/cheatsheet#latency) has the full table.

## Measuring without fooling yourself

- **Don't average percentiles.** The p99 of ten servers isn't the average of ten p99s. Combine histograms instead.
- **Measure from the client.** The server can't see time spent in the network or in a queue in front of it.
- **Beware of coordinated omission.** A load tester that waits for each answer before sending the next goes quiet exactly when your system stalls, and so misses the worst waits. Use one that sends at a fixed rate.
- **Look at the slowest endpoint**, not only the total. A busy health check can hide a broken checkout.

## Taming the tail

When one request fans out to many servers, the slowest decides the total. Some remedies:

- **Hedged requests.** If there's no reply by the p95, send the same request to a second copy and use whichever answers first. It adds about 5% load and can cut p99 sharply.
- **Partial answers.** Return 98 of 100 search shards on time rather than all of them late.
- **Smaller pieces.** Break up large tasks so that small ones don't get stuck behind them.
- **Separate queues** for quick and slow work.

```lab tail-latency
```

## Throughput has a ceiling

Doubling servers rarely doubles throughput. **Amdahl's law** explains the first reason: if 5% of the work can't be shared out, no number of machines makes it more than 20 times faster.

The second reason is worse. Machines that must agree with one another spend time talking, and the talk grows faster than the number of machines. Past some point, adding more makes the system *slower*. The lesson is to remove shared things (locks, one hot row, one coordinator) before adding hardware.

## Batching: trading one for the other

Writing 100 rows in one trip is far cheaper than 100 trips, so throughput rises. But the first row now waits for the other 99, so its latency gets worse. The usual compromise is "send when there are 100, or after 5 ms, whichever comes first". You'll see that setting in databases, queues and network cards.

```quiz
Q: A service handles 500 requests a second and each takes 40 ms. How many are in flight?
- 12.5
* 20
- 200
> 500 × 0.04 seconds = 20.
Q: p50 is steady but p99 has tripled. What is the likeliest story?
- The network is down
* Some requests are queueing behind others or behind one slow dependency
- Everyone is slightly slower
> If everyone were slower, p50 would move too. A growing tail on its own points to queueing or one slow path.
Q: 10% of a job can't run in parallel. What's the most you can speed it up by adding machines?
- 100 times
* 10 times
- There's no limit
> The serial tenth always takes its full time, so the total can't drop below a tenth of the original.
```
