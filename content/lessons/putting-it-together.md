---
title: Putting it together
summary: A repeatable method for any design question, at work or in an interview.
---
You know the parts. This is how to assemble them without freezing at a blank page.

## The method

1. **Narrow it.** Three features, three quality targets. Say what you're leaving out.
2. **Size it.** Requests, storage, bandwidth, and the balance of reads to writes.
3. **Define the edges.** The API calls and the main tables. This settles most arguments.
4. **Draw the simplest version.** Trace one read and one write through it.
5. **Break it.** Multiply the traffic by ten. What fails first? Fix that. Repeat.
6. **Kill things.** Remove each part in turn. What do users see?
7. **Say what you traded.** Every choice cost something. Name it.

Steps 5 and 6 are what the [playground](/playground) is for.

## Watch a design grow

| Users | Bottleneck | Change |
| --- | --- | --- |
| 1,000 | None | One server, one database |
| 100,000 | App CPU | Load balancer and several stateless servers |
| 1 million | Database reads | Cache, then replicas. CDN for files |
| 10 million | Slow work in requests | Queues and workers |
| 50 million | Database writes | Shard by user |
| 100 million | Distance, team size | Regions, separate services |

Each row fixes the problem in front of it. Nobody starts at the bottom.

## In an interview

- Think aloud. Silence can't be marked.
- Offer two options and choose one: "A queue would be quicker to respond but the user sees a delay. I'd take that, because…"
- When you don't know, say so and reason from what you do know.
- Name your design's weakest point before you're asked.

## Mistakes to avoid

- Drawing boxes before asking any questions
- Naming products instead of needs: say "a log I can replay", then "such as Kafka"
- Sharding at 100 requests a second
- Never mentioning failure

Now try [the big one](/playground?challenge=the-big-one), then a [timed interview](/practice).

```quiz
Q: What most often separates strong answers from average ones?
- Knowing more products
* Explaining what each choice gives up
- Drawing more boxes
> Anyone can add a cache. Saying what happens when it's stale, and why that's fine here, shows you understand it.
```
