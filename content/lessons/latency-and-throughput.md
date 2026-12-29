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
```
