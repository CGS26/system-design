---
title: How to think about a system
summary: Every design is a set of trades. Learn the four questions that reveal them.
---
System design is deciding which parts to use, how they talk, and what happens when one of them fails. There is rarely a right answer. There are answers that fit the problem and answers that don't.

Ask four questions, in this order.

1. **What must it do?** List the three features people would miss most. Everything else can wait.
2. **How much of it?** A design for 100 users and one for 100 million share almost nothing.
3. **What must never go wrong?** Losing a payment is a disaster. Losing a "like" is not.
4. **What breaks first?** Something always does. Find it before your users do.

## Functional and quality requirements

*Functional* requirements say what the system does: "users can post a photo". *Quality* requirements say how well: "the feed loads in 200 ms for 99% of requests". Beginners list the first kind. The second kind decides the architecture.

| Quality | The question behind it |
| --- | --- |
| Latency | How long can someone wait? |
| Throughput | How many at once? |
| Availability | How often may it be down? |
| Consistency | May two people see different answers? |
| Durability | Can we ever lose data? |
| Cost | What is this worth? |

## Start with the simplest thing

Here is a complete, respectable architecture. It would run most of the world's websites. Drag the traffic up and see which part gives in first.

```sim single-server
Which box turns orange first? That's your bottleneck.
```

The app server fails long before the database does. So the next step is more app servers, not a new database, a queue or microservices. Each part you add should answer a problem you have seen or can calculate.

> **Remember:** complexity is a cost you pay every day. Buy it only when you can name what it fixes.

```quiz
Q: A startup with 500 daily users asks you to design their backend. What is the best starting point?
* One app server and one relational database, with backups
- Microservices, so that it scales later
- A sharded database, because resharding is painful
> 500 users generate far less than one request a second. A simple design is faster to build, cheaper to run and easier to change once you know what matters.
```
