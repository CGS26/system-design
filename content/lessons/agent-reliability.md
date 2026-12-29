---
title: Making agents reliable
summary: Small mistakes multiply. Step limits, checking, saved progress and evals are how you get from a demo to something people can depend on.
---
The gap between a demo and a product is mostly arithmetic. An agent that's right 95% of the time at each step sounds excellent. Over twenty steps, it finishes correctly about one time in three.

## Mistakes multiply

If every step has to be right, multiply the chances:

| Right at each step | 5 steps | 10 steps | 20 steps | 50 steps |
| --- | --- | --- | --- | --- |
| 90% | 59% | 35% | 12% | under 1% |
| 95% | 77% | 60% | 36% | 8% |
| 99% | 95% | 90% | 82% | 61% |
| 99.9% | 99.5% | 99% | 98% | 95% |

This is why a demo with three steps works and the real task with twenty doesn't. It also shows where to push: going from 95% to 99% helps far more than any clever prompt at the end.

```lab agent-accuracy
```

There are only three levers. Make each step more often right, take fewer steps, or **notice and repair** mistakes before they spread.

## Checking

The third lever is the strongest, because a caught mistake is no longer a mistake. In order of preference:

1. **A rule.** Do the tests pass? Does the total match? Is the answer valid JSON? Exact, instant and nearly free.
2. **A look at the world.** After changing an address, read it back.
3. **A second model** with a clear list of what to check. Useful where no rule exists. It misses things, and it's generous to work that resembles its own.
4. **A person,** for what matters most.

Asking the same model "are you sure?" in the same conversation is the weakest form. It has just argued for its answer. A fresh context with only the question, the answer and the rules does better.

## Limits

Some tasks never end. The agent searches, finds nothing, changes one word and searches again. With no limit, one such task in fifty can add half again to the bill.

Give every task four limits: **steps, time, money, and repeats** of the same call with the same arguments. Set the step limit at about three times a typical task. Lower cuts off honest work. Higher pays for circles.

What happens at the limit matters as much. "I couldn't finish. Here's what I tried and what's left" goes to a person, who can use it. A made-up answer is worse than none.

## Failure in the middle

A ten-step task makes ten calls to a model and several to tools. If each works 99% of the time, about one task in ten hits a failure. An agent that holds its progress in memory then starts again from nothing, repeating steps it has already done, including the ones that sent email.

**Save progress after every step.** Then a failed call is just one step to try again, a restart continues where it stopped, and a model that's down for ten minutes means a pause, not a loss. This is called **durable execution**. Workflow engines do it for you, or you can store the history in a table and use a queue.

Two rules make it safe. Each change needs a [key](/learn/idempotency), because the crash may fall between doing it and recording it. And replay must use the *saved* result of a model call, because asking again would give a different answer.

Take the model down here, wait, and bring it back. The tasks are still there.

```sim support-agent
Take a model down and the router uses the other one. Take both down and the inbox holds everything.
```

## Evals: tests for something that varies

You can't check for one exact answer, so you measure a rate. An **eval** is a set of real tasks, each with a way to score the outcome.

- **Start with 20 to 50 tasks,** from real use, including ones that went wrong. You don't need thousands to see a drop from 90% to 70%.
- **Score the result, not the route.** Is the booking in the database? There are many good paths to it.
- **Run each task several times.** One pass proves little. If it succeeds 3 times in 4, then a customer who needs it to work four days running has a 32% chance.
- **Have it run on every change** to a prompt, tool or model, like any other test.
- **Include what it should refuse,** or you'll train it into doing too much.

When something fails in production, add it to the set. After six months, that collection is worth more than your prompts.

## Partial success

Not all wrong answers are equal. Track at least four outcomes: *right*, *wrong*, *stopped and said so*, and *lost*. "Stopped and said so" is a good outcome. Moving tasks from *wrong* to *stopped* is progress, even when *right* doesn't change.

> **Remember:** multiply before you promise. Then shorten the task, check each step, save progress, and measure on real cases.

```quiz
Q: An agent is right 98% of the time at each step. A task takes 20 steps. How often is the whole task right?
- About 98%
- About 90%
* About 67%
> 0.98 multiplied by itself 20 times is 0.67. Every step has to be right.
Q: Which check is best for generated code?
* Run the tests
- Ask the same model whether it's sure
- Ask a second model to read it
> An exact rule beats an opinion. Use models to check only where no rule exists.
Q: The agent hits its step limit. What should it do?
- Give its best guess as the answer
- Raise its own limit
* Say that it stopped, with what it tried, and hand over
> An honest stop is useful to the person who takes over. A guess looks like an answer.
```
