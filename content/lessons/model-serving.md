---
title: Serving models at scale
summary: GPUs, batching, KV cache, quantisation, semantic caches and MCP. What happens behind an AI feature.
---
[Building with language models](/learn/ai-systems) looks at an AI feature from the outside. This lesson looks at the machines that run the model, and at what makes them fast or expensive.

## Why it isn't an ordinary service

A web server handles hundreds of requests at once on a cheap machine. A large model needs one or more **GPUs**, each costing dollars an hour, and one answer may take ten seconds. Waste that would go unnoticed elsewhere dominates the bill here.

## Two phases

1. **Prefill** reads the whole prompt at once. It's limited by calculation speed, and it sets the *time to first token*.
2. **Decode** writes the answer one token at a time. It's limited by how fast memory can be read, and it sets the *speed of writing*.

A long document with a short answer is mostly prefill. A long story from a short prompt is mostly decode. They need different tuning, and very large sites run them on separate machines.

## Will it fit?

A model's size in memory is its number of parameters times the bytes for each one:

| Format | Bytes each | A 70-billion model |
| --- | --- | --- |
| 16-bit | 2 | 140 GB |
| 8-bit | 1 | 70 GB |
| 4-bit | 0.5 | 35 GB |

**Quantisation** stores the numbers with less precision. Going to 8 bits usually costs little quality, and 4 bits a little more. Always measure it on *your* task, because averages hide the cases that got worse.

If it doesn't fit on one GPU, split it over several. They must then talk constantly, so keep them in one machine with fast links.

## The KV cache

To write each new token, the model looks back at all earlier ones. Saving that work is the **KV cache**. It grows with every token and every user, and can take more memory than the model itself. When it's full, new requests must wait. So *memory*, not calculation, often decides how many people you can serve.

Requests that begin with the same text can share that part. This is **prefix caching**. Put the fixed instructions first and the changing parts last. A date at the top of the prompt spoils it for everybody.

## Batching

A GPU is wasted on one request. Older servers waited for a group, ran it, and waited for the longest answer to finish. **Continuous batching** lets requests join and leave after every token. It raises output several times over, and is now standard in servers such as vLLM.

There's still a trade. Bigger batches mean more total output, and slower writing for each person. People read about 5 to 10 tokens a second, so choose a floor above that and fill the machine up to it.

## Speculative decoding

A small, fast model guesses the next few tokens, and the large one checks them all in one go. Good guesses are kept and the first bad one is replaced. The result has the *same quality* as the large model alone, and is often two or three times faster. It helps most with predictable text, such as code.

## Scaling

Ordinary autoscaling watches the CPU, which says nothing here. Watch the number of waiting requests and how full the KV cache is.

Starting a new server means finding a free GPU and loading many gigabytes, which takes minutes. So keep some spare, scale early, and have a plan for overload: a smaller model, a shorter answer, or an honest "please wait".

Send each conversation to the server that already holds its cache, but not if that one's overloaded.

## Skipping the model

- **Exact cache**: same question, same answer. Safe and simple.
- **Semantic cache**: a *similar* question gets a stored answer, using [embeddings](/learn/search). It's risky. "Flights to Paris" and "flights from Paris" look almost identical. Use it for general help text, with a strict threshold, and never across users where answers are personal.
- **Routing**: a small model answers easy questions and passes on hard ones.
- **Batch jobs**: work that can wait for hours often costs about half with providers.

## Connecting tools: MCP

Each AI app once needed its own connector for each outside tool. The **Model Context Protocol** (MCP) is an open standard for this. A *server* offers tools, documents and prompts. Any app that speaks MCP can use them.

An MCP server is an API with an unusual caller, so the usual rules hold. Check permissions as the *user*, not as the model. Keep tools few and clearly described. Treat everything a tool returns as untrusted, since it may contain [instructions aimed at the model](/learn/ai-systems). Ask a person before anything that can't be undone.

Take the model down below, and watch what still works.

```sim ai-assistant
```

## Smaller, ordinary models

Fraud scores and rankings run on normal CPUs in a few milliseconds. For these, the hard parts are elsewhere: fetching the inputs quickly, using the same calculation as in training, and releasing gradually. [Machine learning systems](/learn/ml-systems) covers them.

## Rent or run?

| | An API | Your own GPUs |
| --- | --- | --- |
| Pay for | Tokens | Hours, busy or not |
| Start | Today | Weeks |
| Best when | Load is small or uneven | Load is steady and heavy, or data can't leave |

A GPU that's busy 10% of the time makes each token ten times dearer than the brochure says. Compare at your *real* use.

## What to measure

Time to first token and tokens a second, both at p95. Output for each GPU. KV cache use. Cost for each finished task, not each token. And quality, on a fixed set of examples, after *every* change to the model or its settings.

> **Remember:** memory is the limit, batching is the lever, and idle GPUs are the bill.

```quiz
Q: The GPU isn't calculating at full speed, yet requests are waiting. What's the likely limit?
- The network
* Memory for the KV cache is full
- The prompt is too short
> Each active conversation holds memory. Shorten contexts, share prefixes or add memory.
Q: You put "Today is 4 March, 10:12:07" at the top of a long fixed prompt. What's the effect?
* The shared prefix changes every second, so it can't be reused
- None
- Better answers
> Prefix caching works only while the beginning is identical. Move the changing part to the end.
```
