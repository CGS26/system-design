---
title: Running agents in production
summary: Tracing, cost for each finished task, choosing models, and releasing changes to something that never behaves quite the same way twice.
---
An agent in production raises questions your usual dashboards can't answer. Why did it do *that*? Is it better than last week? What does one finished task cost? This lesson is about being able to answer them.

## Trace every step

With ordinary software you can read the code to learn what it would do. With an agent, the only account of what happened is the one you recorded. So for each task keep a [trace](/learn/observability), with one entry for each step:

- the exact prompt sent, or enough to rebuild it
- the model, its version and settings
- the tool, its arguments, and what came back
- tokens in and out, time, and cost
- the version of your prompt and tools

Then read some. Twenty traces read properly on a Monday will teach you more than any chart. You'll find the tool that always returns too much, and the step where it goes wrong every time.

They hold people's private messages. Limit who can read them, hide what you don't need, and [delete them on a schedule](/learn/data-protection).

## What to measure

| Measure | Why it matters | Warning sign |
| --- | --- | --- |
| Tasks right | The point of the whole thing | Falls after a change |
| Stopped and handed over | Honest limits | Rises: something it needs is broken |
| Harmful actions | Trust | Anything above your line |
| Steps for each task | Early sign of confusion | Rises with no change in the work |
| Time for a task | People are waiting | The slowest tenth drifts up |
| **Cost for each correct task** | Whether it's worth running | Higher than doing it by hand |

You can't mark every task, so combine three views. Check cheap signals on all of them: did the user undo it, ask again, or reach for a person? Have a model mark a sample against a clear guide. Have a person mark a smaller sample, and use it to check the marking model.

## Cost for each correct task

Price per token is the wrong number. What you want is:

> all spending on the agent ÷ tasks that came out right

Suppose the cheap model costs 2 cents a task and is right 60% of the time. The better one costs 5 cents and is right 95% of the time. That's 3.3 cents against 5.3 for each success, so cheap looks better. But every failure takes a person five minutes, worth about $3. Now it's **$1.22 against $0.20** a task. Count what failure costs.

Where the money goes, and what to do about it, in the order that usually pays:

1. **Fewer steps.** Better tools, or a tool that does three steps in one.
2. **Smaller contexts.** [Notes, selection and summaries](/learn/agent-context).
3. **Identical beginnings,** so repeated prompts are cheaper.
4. **Routing.** Small model for easy steps, large for hard ones.
5. **Batches** for work that can wait until tonight.

## Choosing a model for each step

Within one task, steps differ. Reading a date from a page is easy. Planning isn't. A **model router** sends each step to the smallest model that can do it.

```sim agent-router
Open it in the playground and slide the router. Up to 70% it only saves money. Beyond that, it costs correct answers.
```

Prove the routing with your evals before you trust it. A small model that fails and tries again three times isn't cheap. And keep a second supplier behind the same router, tested, for the day the first is down.

## Sharing a limited model

Your model has a ceiling, whether it's GPUs you run or a rate limit you've been given. Agents hit it in a nasty way: one keen agent can use the lot.

- **Slow down when told to.** On "too many requests", wait and [retry with a growing delay](/learn/resilience). Leave the backlog in the queue, where nothing gets lost.
- **Separate the urgent from the patient.** People waiting come before the nightly job.
- **Set a budget** for each customer, each task and each day. Stop at the limit and say so.

## Releasing a change

One word in a prompt can change behaviour everywhere, so a prompt is code. Keep prompts, tool descriptions and model versions together in version control, and release them as one unit.

1. **Evals** on every change. Compare with the current version on the same tasks.
2. **Shadow.** Run the new version beside the old on real tasks, with its actions switched off, and compare what it *would* have done.
3. **Canary.** Give it 1% of tasks, then 10%, watching the measures above.
4. **Pin the model version.** If the supplier updates it silently, your behaviour changes without a release.
5. **Finish old tasks on the old version.** A task that began an hour ago has history written for the old tools.

Rolling back must take a minute. Practise it.

## Give it more rope slowly

New agents should start by *suggesting*, with a person doing. Then the agent does, and a person approves everything. Then a person approves only what's risky. Move up a step for one kind of task at a time, when the numbers say so, and be ready to move back.

> **Remember:** record every step, count what a correct task costs with failures included, and release prompts as carefully as code.

```quiz
Q: Which number best tells you whether an agent is worth running?
- Price per thousand tokens
- Requests a second
* Total cost divided by tasks done correctly, including what failures cost
> Cheap tokens are no bargain if a person has to redo the work.
Q: Behaviour changed overnight, and nobody released anything. What do you check first?
* Whether the model version was pinned
- Whether the database is full
- Whether the queue is long
> A supplier can update a model behind the same name. Pin versions and upgrade on purpose.
Q: How do you test a new agent on real tasks without risk?
- Give it to all users for one hour
* Run it in shadow, with its actions switched off, and compare
- Ask it what it would change
> You see real inputs and real decisions, and nothing it decides takes effect.
```
