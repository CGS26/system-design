---
title: Scaling up and scaling out
summary: Bigger machines, more machines, and why "stateless" is the word that decides which you can do.
---
**Scaling up** means a bigger machine. **Scaling out** means more machines.

| | Up | Out |
| --- | --- | --- |
| Effort | Change a setting, restart | Needs a load balancer and careful state |
| Limit | The biggest machine sold | Very high |
| If one fails | Everything stops | The rest carry on |
| Best for | Databases, at first | App servers |

Scaling up is underrated. A single modern server can have hundreds of cores and terabytes of memory. For a database, buying a year of simplicity is often the smart move.

## Stateless servers

You can only add servers freely if any of them can handle any request. That means nothing important lives on one machine.

- Sessions go in a shared store or a signed token.
- Uploaded files go in an object store.
- Scheduled jobs run once somewhere, not once per server.

```sim load-balanced
Take one server down. Nobody notices, because no server is special.
```

## Autoscaling

Autoscaling adds servers when they get busy and removes them when it's quiet. It saves money and handles daily rhythms well. It isn't instant: noticing takes a minute, starting takes another. A sudden spike will hurt before help arrives, so keep some headroom.

Scale up quickly and down slowly. Otherwise the system flaps, removing servers just before it needs them again.

> **Remember:** more app servers push the problem to whatever they share. That's usually the database.

## The scale cube

There are three separate ways to grow, and big systems use all of them.

| Direction | Meaning | Example |
| --- | --- | --- |
| **Copy** | Identical servers behind a balancer | Ten app servers |
| **Split by function** | Different services for different jobs | Search apart from checkout |
| **Split by data** | Same code, different customers | Users A to M here, N to Z there |

Copying is the easiest, so start there. Splitting by data is the only one that scales writes.

## Where should the state go?

"Stateless" doesn't mean no state. It means the state lives somewhere built to keep it.

| State | Put it in |
| --- | --- |
| Sessions | A shared cache, or a signed cookie |
| Uploads | An object store |
| Shopping basket | A database, so it survives |
| Counters and limits | A shared cache |
| Work in progress | A queue |
| In-memory cache | Fine on the server, if losing it is harmless |

**Sticky sessions** are the shortcut: the balancer sends each user to the same server every time. It gets you going, but a server's death signs out all its users, and load becomes uneven. Treat it as temporary.

## Autoscaling in detail

**What to measure.** CPU works for computing. For services that mostly wait on others, use requests in flight. For workers, use the age of the oldest queued message.

**Three styles:**

- *Reactive*: add servers when a measure passes a target.
- *Scheduled*: add them at 8 a.m. because you know the rush comes at 9.
- *Predictive*: forecast from past weeks.

**Make starting fast.** Prebuilt images, small packages and connections opened before the server reports ready. If starting takes five minutes, autoscaling can't help with a spike of two.

**Set a maximum.** Without it, a bug or an attack scales your bill. And check that the database can accept the connections: 200 app servers with 20 connections each is 4,000, and most relational databases struggle well before that. A **connection pooler** in between lets many clients share a few.

## Scaling a database, in order

1. Fix the slow queries and missing indexes. This alone often buys ten times.
2. Cache what's read often.
3. Move to a bigger machine.
4. Add read replicas.
5. Move separate areas, such as logs or analytics, to their own database.
6. [Shard](/learn/sharding).

Each step costs more than the one before. Many teams jump to step 6 and find they were missing an index.

## Why ten servers aren't ten times faster

Two things get in the way as you add machines.

**Waiting.** Some work has to go one at a time, such as taking a lock. If 5% of a job can't be shared, no number of machines makes it more than 20 times faster. That's *Amdahl's law*: the limit is 1 ÷ 0.05.

**Talking.** Machines that must agree have to message each other. Four machines have 6 pairs, and forty have 780. At some point another machine adds more talking than work, and the whole gets *slower*. Adding this second cost gives the *universal scalability law*.

You'll recognise it in a load test. Throughput climbs, flattens, then bends down. When it bends down, adding servers is the wrong fix. Find what they share and make them share less: split the lock, shard the data, or let each server keep its own copy.

## Finding the next bottleneck

There is always exactly one tightest point. Widening anything else does nothing. When you relieve it, another appears elsewhere. So work in a loop: load test, find the first thing to saturate, fix it, repeat. Stop when you've reached the load you need plus some room.

```quiz
Q: Users are randomly signed out after you add a second server. Why?
- The load balancer is broken
* Sessions are stored in each server's memory
- Two servers can't share a domain
> The second server has never seen the session. Move sessions to a shared store or use signed tokens.
Q: Your app scaled from 10 to 200 servers and the database now refuses connections. What's the usual fix?
- 200 databases
* A connection pooler between the app and the database
- Longer timeouts
> Most connections are idle at any moment. A pooler lets many servers share a few real ones.
```
