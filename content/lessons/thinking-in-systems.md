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

## Turning a vague request into requirements

"Build something like Instagram" isn't a problem you can solve. These questions turn it into one:

- **Who uses it**, and what are they trying to get done?
- **What are the two or three core actions?** For Instagram: post a photo, follow someone, see a feed.
- **How many people**, where, and how often?
- **How is data used?** Mostly read or mostly written? Recent items or all of history?
- **What does failure cost?** Annoyance, money or safety?
- **What's fixed already?** Budget, team size, laws, a system you must connect to.

Then write the quality targets with numbers. "Fast" can't be tested. "99% of feed loads finish in 300 ms at 20,000 requests a second" can.

## The building blocks

Nearly every system is made from the same dozen parts. The whole course is about these and how they fail.

| Part | Job | Lesson |
| --- | --- | --- |
| Client | Shows things, sends requests | [Request journey](/learn/request-journey) |
| DNS | Turns names into addresses | [DNS](/learn/dns) |
| CDN | Keeps copies near users | [CDN](/learn/cdn) |
| Load balancer | Spreads requests | [Load balancing](/learn/load-balancing) |
| Gateway | One front door with rules | [Proxies](/learn/proxies) |
| App server | Your logic | [Inside a server](/learn/inside-a-server) |
| Cache | Fast copies | [Caching](/learn/caching) |
| Database | The truth | [Choosing a database](/learn/choosing-a-database) |
| Object store | Large files | [Object storage](/learn/object-storage) |
| Queue | Work for later | [Queues](/learn/queues) |
| Stream | A replayable history | [Event streams](/learn/event-streams) |
| Search index | Finding text | [Search](/learn/search) |

## The trades you'll meet again and again

| You gain | You pay with |
| --- | --- |
| Speed, by caching | Answers that may be out of date |
| Survival, by copying | Copies that can disagree |
| Write capacity, by splitting | No easy joins or transactions |
| Quick replies, by queueing | The work isn't finished when you say "done" |
| Independent teams, by separating services | Network failures between them |
| Flexibility, by adding layers | More to understand at 3 a.m. |

When you propose something, say both columns. "Add a cache" is half a sentence.

## Reversible and irreversible choices

Some decisions are doors you can walk back through, such as which cache library to use. Decide those quickly. Others are very hard to undo: the shard key, a public API, how you identify users. Slow down for those.

A useful habit is to write a **decision record**: half a page with the situation, the options, the choice and what would make you change your mind. In two years it's the only thing that will explain why.

## How systems really fail

New designers worry about servers catching fire. Most outages come from duller things:

- a change to code or configuration
- running out of something: disk, connections, memory, a certificate's validity
- one slow dependency holding up everything behind it
- a sudden increase in traffic, often caused by your own clients retrying

You'll find a lesson here for each.

```quiz
Q: A startup with 500 daily users asks you to design their backend. What is the best starting point?
* One app server and one relational database, with backups
- Microservices, so that it scales later
- A sharded database, because resharding is painful
> 500 users generate far less than one request a second. A simple design is faster to build, cheaper to run and easier to change once you know what matters.
Q: Which of these is a testable quality requirement?
- The site should be very fast
* 99% of searches finish within 400 ms at 5,000 a second
- Users can search for products
> It has a measure, a target and the conditions. The third option is a functional requirement.
```
