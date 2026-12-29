---
title: Making it faster
summary: Measure, find the one slow thing, fix it, repeat. A method that beats guessing every time.
---
Most optimisation work is wasted, because it's done to the wrong part. The method matters more than the tricks.

## The loop

1. **Set a target.** "Search under 300 ms at p99, with 2,000 a second."
2. **Measure** where the time goes now.
3. **Fix the largest part.**
4. **Measure again.** Keep the change only if it helped.
5. Stop when you reach the target.

Halving something that takes 5% of the time gains 2.5%. Halving what takes 60% gains 30%.

## Where to look first

In a typical web app, in this order:

1. **Too many queries** (N+1)
2. **A missing index**
3. **Calls in sequence** that could be parallel
4. **Fetching too much**: all columns, thousands of rows
5. **No cache** for something repeated
6. **Large responses**, not compressed
7. Your own code's CPU use

Most teams start at number 7.

## Do less

The quickest work is what you skip.

- Don't fetch what you don't show.
- Page long lists.
- Compute once, store the result.
- Do it later, in a [queue](/learn/queues).
- Do it before, at build time or overnight.
- Refuse early what will fail anyway.

## Do it together, or at once

- **Batch**: one query for 100 IDs.
- **Parallel**: three independent calls of 100 ms take 100 instead of 300.
- **Pipeline**: send the next before the last has answered.

```js
// 300 ms
const user = await getUser(id);
const orders = await getOrders(id);
const offers = await getOffers(id);
// 100 ms
const [user2, orders2, offers2] = await Promise.all([getUser(id), getOrders(id), getOffers(id)]);
```

Limit how many run at once, or you'll crush what you're calling.

## Frontend

For most sites, more time passes in the browser than on the server.

| Problem | Fix |
| --- | --- |
| Large images | Right size, AVIF or WebP, lazy loading below the fold |
| Too much JavaScript | Split by page, remove unused libraries |
| Text appears late | Preload fonts, show a fallback first |
| Page jumps about | Give images and ads fixed sizes |
| Slow reactions | Break up tasks longer than 50 ms |
| Third-party scripts | Remove them. Load the rest last |

Test on a mid-range phone with a slow connection. Your laptop is lying to you.

**Feeling fast** counts as well. Show the change at once and confirm in the background. Show the page's outline while content loads. Fetch the next page when the pointer moves over the link.

## Load testing

| Test | Question |
| --- | --- |
| **Load** | Does it meet the target at expected traffic? |
| **Stress** | Where does it break, and *how*? |
| **Spike** | Can it take a sudden jump? |
| **Soak** | Does something leak over 24 hours? |

To make it mean something:

- Use realistic data sizes. An empty database is always quick.
- Use a realistic *mix*, with popular and rare items. Repeating one request only tests your cache.
- Send at a **fixed rate**, not "as fast as replies come back".
- Run the generators on other machines.
- Ramp up slowly, and watch for the bend where latency rises. That's your capacity.

The [playground](/playground) lets you see that bend: push the traffic up and watch the slowest 1%.

## Capacity planning

1. Know the capacity of one unit, from a test.
2. Know what drives load: users, orders, devices.
3. Forecast it, including events. Black Friday isn't a surprise.
4. Keep enough spare to lose a zone.
5. Know how long it takes to get more. Cloud quotas count, so ask before you need them.

## Profiling

When it really is the CPU, use a **profiler**. A flame graph shows functions as bars, where width is time. Look for wide bars you didn't expect: parsing JSON, logging, building patterns inside a loop, copying. Also check memory, since creating millions of small objects makes the garbage collector work.

## Keeping it fast

Without a guard, every site gets slower. Set a **budget**, such as "at most 200 KB of JavaScript" or "p99 under 300 ms", and have the build fail or an alert fire when it's crossed.

> **Remember:** readable code that's fast enough beats clever code that's faster than anyone needs.

```quiz
Q: A page takes 900 ms: 600 in 40 similar queries, 200 in rendering, 100 in the network. What first?
- A faster templating library
* Replace the 40 queries with one or two
- A CDN
> It's two thirds of the time and the easiest to fix.
Q: Your load test asks for the same product a million times and passes. What did it prove?
- The system is ready
* That the cache works
- The database is quick
> Real traffic covers many items, including rare ones that miss the cache.
```
