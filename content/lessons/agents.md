---
title: What an agent is
summary: A model in a loop with tools. What each part does, how much to let it decide, and when an ordinary program is the better choice.
---
A chat model answers once. An **agent** keeps going: it decides on a step, does it, looks at the result, and decides again until the task is finished. That small change turns a text generator into something that can book, fix, search and break things.

## The loop

Strip away the names and every agent is this:

```text
history = [instructions, task]
while steps < limit:
    reply = model(history, tools)
    if reply is a final answer: return it
    result = run(reply.tool, reply.arguments)   # your code, not the model
    history += [reply, result]
hand over to a person
```

Three things to notice:

1. **The model never does anything itself.** It writes a request, such as `look_up_order(812)`. Your program decides whether to run it. Every safety measure you have lives in that gap.
2. **The history grows.** The model remembers nothing between calls, so each step sends everything so far.
3. **The number of steps isn't known.** The same task may take four steps today and fourteen tomorrow. Time, cost and load all vary with it.

## The parts

| Part | Its job | If it's missing |
| --- | --- | --- |
| Model | Decides the next step | Nothing happens |
| Tools | Look things up and change things | It guesses from memory |
| Memory | Keeps notes outside the prompt | Long tasks get slow and dear |
| Queue | Holds tasks until an agent is free | People wait on a frozen page |
| Guardrail | Checks what goes in and out | Planted instructions get through |
| Approval | A person agrees to risky steps | Mistakes become actions |

Here is the smallest useful version. It's healthy: no errors, quick replies. Now look at **tasks correct**.

```sim agent-loop
Nothing is failing, and about one task in eight is wrong. Take the tools down and see what the work does.
```

That gap is the main lesson of this track. Ordinary software fails loudly. An agent can be up, fast and wrong, and no error is ever raised.

## How much should it decide?

"Agent" isn't yes or no. Think of a ladder, and climb only as far as the task makes you:

| Level | Who chooses the steps | Example |
| --- | --- | --- |
| One call | Nobody, there's one step | Sort an email into a folder |
| Chain | Your code, always the same | Extract, check, then write a summary |
| Router | The model picks one of your paths | Refund, technical or sales question |
| Agent | The model, step by step | Find out why this test fails |
| Several agents | Models hand work to models | Research a market from many angles |

Each rung up buys flexibility and pays with time, money and certainty. A fixed chain can be tested like any program. A free agent has to be measured, because it won't do the same thing twice.

**A simple test:** can you draw the flowchart? If yes, write the flowchart in code and call the model inside the boxes. If the path depends on what turns up along the way, an agent earns its place.

## What makes a task suit an agent

- **The steps can't be listed beforehand.** Fixing a bug depends on what the bug is.
- **Success can be checked.** Tests pass, totals match, a form is accepted. Checking makes looping useful, because the agent can tell that it isn't done.
- **Mistakes can be undone,** or caught before they matter.
- **It's worth the price.** Ten model calls to save someone five seconds is a bad trade.

Poor fits: sums and lookups a query answers exactly, anything that must be right every time with nobody checking, and replies needed in under a second.

## An agent is a slow, bursty worker

From the outside, an agent looks like a job that takes seconds to hours and spends nearly all of that time waiting. So much of what you already know applies:

- Put tasks in a [queue](/learn/queues) and reply at once with an ID. Show progress over a [stream](/learn/realtime).
- One small server runs many agents, since they mostly wait for the model.
- The model is the narrow part. Ten steps a task turns 5 tasks a second into 50 calls.
- Give each task a key, so that a [repeat](/learn/idempotency) doesn't do the work twice.

Work out the size before you draw anything:

| Quantity | Working | Result |
| --- | --- | --- |
| Tasks | 200,000 a day ÷ 86,400 × 3 for peak | 7 a second |
| Model calls | 7 × 10 steps | 70 a second |
| Tasks open at once | 7 × 40 seconds each | 280 |

## Which part to blame

When an answer is wrong, there are only a few places to look, and looking in order saves days:

1. **Did it have the facts?** Read what was in the prompt at that step.
2. **Did it have the right tool,** and did the description make that clear?
3. **Did a tool fail or return nonsense?**
4. **Then** ask whether a better model would have managed.

People tend to start at number four. It's usually one of the first two.

> **Remember:** an agent is a loop, a model and some tools. Use the least freedom that does the job, and measure whether the work is right, not only whether the system is up.

```quiz
Q: The model replies `delete_account(41)`. What has happened to account 41?
- It has been deleted
* Nothing yet, because your code decides whether to run it
- It has been locked
> The model only writes a request. The checks belong in the code that receives it.
Q: Every invoice goes through the same four steps. What should you build?
* A fixed chain in code, with the model inside the steps that need it
- An agent with four tools
- Four agents
> If you can draw the flowchart, write it. You get the same result with less cost and far easier testing.
Q: An agent's dashboard shows 0% errors and fast replies. Is it doing well?
- Yes
- Yes, if the cost is low too
* You can't tell until you measure whether its answers are right
> A wrong answer is a successful request. Correctness needs its own measurement.
```
