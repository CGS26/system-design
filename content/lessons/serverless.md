---
title: Serverless and edge computing
summary: Code without servers to look after, what it's wonderful at, and where the bill turns nasty.
---
There are servers, of course. You just don't see, patch or pay for idle ones.

## What it means

**Functions** (AWS Lambda, Google Cloud Functions, Cloudflare Workers) run your code for each event and then go away. More widely, "serverless" covers anything that scales to zero and is paid by use: object storage, queues, some databases, container platforms.

| | Servers | Functions |
| --- | --- | --- |
| Idle cost | Full price | Nothing |
| Scaling | You arrange it | Automatic, within limits |
| Long tasks | Fine | A time limit, often 15 minutes |
| Local memory between requests | Yes | Not reliable |
| Control | Full | Little |

## Cold starts

The first request to a new copy must load your code: from a few milliseconds to several seconds. Later requests reuse a warm copy.

What makes it worse: big packages, heavy frameworks, slow languages to start, and work done at startup. What helps:

- Ship only what you need.
- Open connections once, outside the handler, so warm copies reuse them.
- Pay to keep some copies ready, for the paths where it matters.

Edge platforms that use lightweight **isolates** instead of containers start in a few milliseconds, in exchange for a more limited environment.

## The database connection problem

Traffic jumps, 2,000 copies start, each opens a database connection, and the database falls over. The function scaled. Its neighbour didn't.

- Put a **connection pooler** in between.
- Use a database with an HTTP interface.
- Set a **maximum concurrency** for the function.

That limit is also your protection from a surprising bill.

## Designing for it

- **Stateless and [idempotent](/learn/idempotency).** Events can arrive twice.
- **Small time limits**, so a stuck call doesn't cost 15 minutes a thousand times.
- **Don't chain functions by calling each other.** You pay for both while one waits. Use a queue or a [workflow](/learn/job-scheduling).
- **Beware of loops.** A function that writes to the bucket that triggers it will run for ever, at your expense.

## The money

Example prices, to show the shape: $0.20 for a million calls, plus $0.0000167 for each GB-second.

For 200 ms at 512 MB, a million calls cost 0.2 × 0.5 × 1,000,000 × 0.0000167 = $1.67, plus $0.20, so about **$1.87**.

| Load | Functions | Two small servers |
| --- | --- | --- |
| 1 million a month | $2 | $60 |
| 30 million a month | $56 | $60 |
| 1 billion a month | $1,870 | Perhaps $600 |

Cheap when quiet or uneven, dear when steady and busy. Add the gateway in front, logs and data transfer, which often exceed the functions themselves. Also count the hours you don't spend looking after machines.

```sim serverless-app
Drag the traffic up. Copies start by themselves until the gateway's limit.
```

## Good and bad fits

**Good:** webhooks, resizing images, scheduled jobs, gluing services together, prototypes, traffic that's mostly nothing.

**Poor:** steady heavy traffic, long-lived connections, large models or files in memory, strict latency.

## Computing at the edge

Edge functions run in hundreds of places, close to users. They're excellent for work that needs *no central data*: redirects, checking tokens, A/B tests, changing headers, assembling cached pieces.

If your function in Sydney makes three queries to a database in Virginia, it's slower than running in Virginia. **Put computing next to the data, or bring the data along.** Edge key-value stores do the latter: reads are quick everywhere, writes take up to a minute to spread.

## Lock-in

The function is easy to move. The triggers, permissions and queues around it aren't. Keep your logic in ordinary modules with a thin handler, so it can be tested and moved. Then stop worrying. Avoiding all lock-in usually costs more than changing one day would.

## Watching it

There's no machine to log in to, so you need good logs and [traces](/learn/observability) from the start. Watch concurrency against its limit, throttled calls, cold start share, and cost per day. **Set a budget alert on day one.**

## Smaller than a container

**WebAssembly** runs compiled code from many languages in a tight sandbox that starts in under a millisecond, where a container takes far longer. That suits running code at the edge, or running plug-ins written by your customers. It can reach only what you hand to it, which is good for safety and sometimes awkward for programs that expect a full operating system.

```quiz
Q: Traffic spikes, functions scale to 3,000 copies, and the database refuses connections. What's the best fix?
- A bigger function
* A connection pooler and a concurrency limit
- Turning off scaling
> Infinite scaling in front of something finite just moves the failure. Match them.
Q: Which job is the worst fit for functions?
- Resizing uploaded photos
- A nightly clean-up
* A chat server holding 100,000 open connections
> Functions are made for short pieces of work. Long-lived connections need something that stays.
```
