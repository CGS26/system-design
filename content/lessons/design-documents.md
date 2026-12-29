---
title: Requirements, diagrams and decisions
summary: Turn a vague request into numbers, draw it so others understand, and record why you chose it.
---
A design that only exists in your head can't be questioned, improved or remembered. This is the part of the job that makes senior engineers senior.

## Two kinds of requirement

**Functional requirements** say what the system does: "users can upload a photo". **Non-functional requirements** say how well: how fast, how many, how safe. The second kind decides the architecture. The first kind is the same for ten users or ten million.

| Quality | Weak | Useful |
| --- | --- | --- |
| Speed | "Fast" | 99% of searches under 300 ms |
| Scale | "Lots of users" | 5,000 requests a second at peak, doubling yearly |
| Availability | "Always up" | 99.9% a month for checkout, 99% for reports |
| Durability | "Don't lose data" | Lose at most 1 minute of orders in a disaster |
| Freshness | "Real time" | Visible to others within 5 seconds |
| Security | "Secure" | Staff can't see card numbers |
| Cost | "Cheap" | Under $0.002 for each order |

If nobody can give a number, suggest one. "Is it fine if a new post takes ten seconds to appear?" gets a real answer. "What are the consistency requirements?" gets a shrug.

## Say what you won't do

List the things that are out of scope. "No video in the first version" saves more time than any clever component. It also stops the slow growth of a project that nobody agreed to.

## Four levels of diagram

The **C4 model** is a simple way to choose how much to show.

1. **Context.** Your system as one box, with its users and the outside systems it talks to.
2. **Containers.** The things you run: web app, API, database, queue. Note that "container" here doesn't mean Docker.
3. **Components.** The main parts inside one of those.
4. **Code.** Classes. Rarely worth drawing.

Most teams need only the first two. A diagram that mixes levels, with a class next to a data centre, confuses everybody.

Label every arrow with what travels along it and which way the request goes. Say what's synchronous. A box called "Processing Service" and an unlabelled line tell the reader nothing.

## Sequence diagrams

Boxes show what exists. A **sequence diagram** shows what happens, in order, with time running down the page:

```text
Browser        API          Database      Queue
   | POST /order |              |            |
   |------------>| save order   |            |
   |             |------------->|            |
   |             | order.placed |            |
   |             |-------------------------->|
   | 201 Created |              |            |
   |<------------|              |            |
```

Draw one for each important flow, and then one where something fails. What if the API stops between saving the order and adding the message? Drawing the line makes the gap visible, and leads you to the [outbox](/learn/event-driven).

## The design document

Also called an **RFC**, a request for comments. Two to five pages is usually right.

1. **The problem**, in terms of users, with numbers
2. **Goals, and what's out of scope**
3. **The proposal**, with one diagram
4. **Alternatives**, including doing nothing, and why not
5. **Risks**: what could go wrong and how you'd notice
6. **Rollout**: how it ships in steps, and how it's undone
7. **Open questions**

Section 4 is the one people skip and the one reviewers need. A proposal without alternatives looks like a decision that was made before anybody asked.

Send it before you build. Name who must agree and by when. Silence isn't approval.

## Decision records

An **architecture decision record**, or ADR, is a page about one choice, kept beside the code:

```text
# 14. Use PostgreSQL for orders
Status:    accepted, 3 March 2026
Context:   Orders need transactions. The team knows SQL. Peak is 400 writes a second.
Decision:  One PostgreSQL primary with two replicas.
Costs:     We'll need to shard above roughly 10,000 writes a second.
Revisit:   when sustained writes pass 5,000 a second.
```

Never edit an old one. Write a new record that replaces it. In two years, someone will ask "why on earth did they do this?", and the answer will be there.

## Weighing options

Every choice gives something up. If you can't name what, you haven't understood it yet. A small table keeps the discussion fair:

| | Managed queue | Run our own |
| --- | --- | --- |
| Monthly bill | $900 | $300 |
| Our time | Almost none | 2 days a month |
| If we're wrong | Switch in a week | Harder to leave |

Ask how hard the choice is to undo. If it's easy, decide today. If it's hard, such as a data model or a public API, spend the time.

## Build or buy

Build what makes you different. Buy or rent the rest. Sign-in, payments and email look simple and aren't. Count the years of upkeep, not just the weeks of building, and check how you'd get your data out if you had to leave.

> **Remember:** write numbers, not adjectives. Then write down what you decided against, and why.

```quiz
Q: Which requirement most affects the architecture?
- Users can rename a photo
* Search answers within 200 ms for 50,000 people at once
- The logo appears on each page
> It sets speed and scale, which decide caching, indexes and the number of servers.
Q: The team replaces a decision recorded two years ago. What happens to the old record?
- Delete it
- Edit it to match
* Keep it, and add a new one that replaces it
> The history explains why the system looks as it does.
```
