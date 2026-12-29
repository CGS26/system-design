---
title: Workflows and teams of agents
summary: Chains, routers, parallel work and lead agents. How to split a job up, hand work over, and tell when one agent is enough.
---
One agent with a long task runs into two walls: mistakes multiply, and the context fills up. Splitting the work helps with both. It also brings back every problem of [distributed systems](/learn/thinking-in-systems), so split for a reason.

## Five shapes

| Shape | How it works | Good for | Watch out for |
| --- | --- | --- | --- |
| **Chain** | Fixed steps, each checked before the next | Outline, then draft, then translate | Slow, because nothing overlaps |
| **Router** | One small decision picks a path | Refund, technical or sales | A wrong turn ruins the rest |
| **Parallel** | Several calls at once, then join | Review for bugs, style and security | Waits for the slowest |
| **Lead and helpers** | A lead splits the task as it goes | Research, large code changes | Parts that overlap or leave gaps |
| **Maker and checker** | One writes, one marks, repeat | Work with clear standards | Going round forever |

The first three are **workflows**: your code decides the order. The last two let a model decide. Combine them freely. A common, sturdy design is a fixed chain with one agent inside one of its boxes.

## What a team buys

A lead agent reads the question, splits it into parts and gives each to a helper. Helpers run side by side, each with an empty context, and send back short answers.

```sim agent-team
Take the search tool down. Then take the helpers down and see where tasks pile up.
```

- **Time.** Three parts of 40 seconds take 40 seconds, not two minutes.
- **Focus.** A helper sees only its own part. Its fifty pages of reading never reach the lead.
- **Different powers.** The helper that reads the web has no access to your customer records. That's a safety wall, not only tidiness.

## What a team costs

- **Money.** Several times the tokens of one agent for the same question, because each helper needs its own instructions and reads its own sources.
- **Certainty.** If all three parts must be right and each is right 95% of the time, the whole is right 86% of the time.
- **Lost meaning.** The lead writes two sentences. The helper knows nothing else, guesses the rest, and answers a slightly different question.

So teams suit work that's **wide**: many independent things to read or check. They suit work that's **deep** badly: writing one program or one argument, where every decision depends on the last. Two agents editing the same file is two people editing the same file.

**Start with one agent.** Add helpers when you can point at the wall you've hit.

## Handing over well

Most failures in teams are poor hand-overs, as they are with people. A good one says:

1. The goal, and why it's wanted
2. What's already known, with links to it
3. What *not* to do, because someone else is doing it
4. What to send back: which fields, how long
5. When to stop

Pass large results by reference. The helper saves its findings to a file and returns the address with a three-line summary. Copying whole reports from agent to agent fills every context along the way.

## Queues between agents

The simplest link is a direct call: the lead asks and waits. It works in a demo. Under load, one slow helper holds the lead, its memory and its place in line.

A [queue](/learn/queues) between them fixes the usual things:

- Bursts wait instead of failing.
- Each kind of agent scales on its own. You may need two leads and thirty helpers.
- A helper that crashes puts its part back, and another picks it up.

Now the lead must notice when all parts are in. Keep a small table with one row for each part and its state. When the last one finishes, wake the lead. Set a deadline too, and decide what happens when two of three have arrived: usually, carry on and *say what's missing*.

## Do people wait?

An agent's answer takes seconds to minutes. Holding a page open that long loses work whenever a phone goes into a tunnel.

1. Accept the task, store it, and reply at once with an ID.
2. Put it in the queue.
3. Send progress as it happens: "Reading 3 of 5 reports". Progress makes waiting bearable, and lets people stop a task that's going the wrong way.
4. Tell them when it's done.

For a chat, where people do expect to wait, show the first words or the first step within a second or two.

## Shared state

When agents work together, something must hold the truth. Don't let it be the conversation. Use an ordinary database: tasks, parts, who's working on what, results. Then the usual tools apply. A [lock or lease](/learn/distributed-locks) stops two helpers taking one part. A version number stops one overwriting another.

Leave the final step to one agent. Many can read and suggest. One writes. It's the same reason a database has [one primary](/learn/replication).

> **Remember:** let code decide whatever code can. Add agents for width, not for depth, give each a complete brief, and put queues and a table between them.

```quiz
Q: Which job suits a lead agent with helpers?
- Writing one tricky function
* Comparing the prices and terms of 30 suppliers
- Answering "what's my balance?"
> Thirty independent things to read can go side by side. The function is one chain of thought, and the balance is a query.
Q: Three helpers must each be right, and each is right 90% of the time. How often is the whole answer right?
- 90%
* About 73%
- 30%
> 0.9 × 0.9 × 0.9 = 0.73. Splitting saves time, and it doesn't add certainty by itself.
Q: Why put a queue between a lead and its helpers?
- It makes the model smarter
- It removes the need for helpers
* Bursts can wait, and a crashed helper's part can be picked up by another
> It separates their speeds and keeps the work safe while nobody is holding it.
```
