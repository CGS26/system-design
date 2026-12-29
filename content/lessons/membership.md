---
title: Who's alive? Finding and watching machines
summary: Heartbeats, gossip and service discovery. How a changing crowd of machines keeps track of itself.
---
In a system of any size, machines come and go all day. Two questions never stop: *who's here*, and *where do I find them?*

## You can't tell slow from dead

A machine that doesn't answer may have crashed, be busy, be paused, or sit behind a broken cable. From outside these look identical. So every failure detector is a guess with two possible mistakes:

- **Too quick**: a healthy machine is declared dead. Its work moves, load rises elsewhere, and more machines look dead.
- **Too slow**: users wait on a machine that's gone.

You can't remove the trade. You can only choose where to stand.

## Heartbeats

Each machine says "I'm here" every second or so. Miss several in a row and you're suspected.

A fixed limit is crude. A **phi accrual** detector learns the normal rhythm of each machine and gives a *level of suspicion* that rises the longer it's silent. Different actions can use different levels: stop sending new requests early, and move data only when nearly certain. Cassandra and Akka use it.

**Who receives them?** With everyone telling everyone, 1,000 machines send a million messages a round. With one monitor, that monitor is a single point of failure.

## Gossip

Each second, every machine picks one at random and swaps what it knows. News spreads like a rumour, roughly doubling each round, so 1,000 machines hear within about ten rounds. The load on each stays the same however large the group.

**SWIM** adds a neat check. If A can't reach B, it asks a few others to try. That tells "B is down" apart from "the link between A and B is down". B is then *suspected*, and has a short time to object before it's removed.

Gossip is eventually consistent. For a short time, machines disagree about who's in. That's fine for routing, and not for deciding who's the leader. For that, use [consensus](/learn/consensus).

| | Consensus store | Gossip |
| --- | --- | --- |
| View | Everyone agrees | Agrees in the end |
| Size | A few servers, thousands of clients | Thousands of equals |
| During a split | The smaller side stops | Both sides carry on |
| Examples | etcd, ZooKeeper | Cassandra, Consul's members |

```lab gossip
```

## Service discovery

`orders` runs on 12 machines whose addresses change with every release. How does `checkout` find one?

1. **Register.** When a copy starts, it (or the platform) adds its address to a **registry**.
2. **Stay registered** by renewing a lease. If it dies, the lease runs out and the entry goes.
3. **Look up**, in one of two ways.

| | Client-side | Server-side |
| --- | --- | --- |
| How | The caller gets the list and picks | The caller uses one address, and a proxy picks |
| Good | No extra hop, smart choices | Callers stay simple |
| Bad | A library in every language | One more thing in the path |

Kubernetes does the second for you with Services. A [mesh](/learn/proxies) does the first without changing your code.

**If the registry goes down**, callers must carry on with the last list they had. An old list with one dead address is far better than an empty one. The same goes for sudden change: if half the list vanishes in a second, suspect the registry first.

## Configuration

The same stores often hold settings: limits, flags, addresses. Services **watch** for changes and update without restarting.

Be careful with this. A setting that reaches every machine in a second can break every machine in a second. Check it, roll it out in stages, and keep the last good version on local disk so that a restart works without the config service.

## Leader for a job

Sometimes exactly one copy should do something, such as cleaning up each night. Have all copies try to take a lease in the shared store. The holder renews it. If it stops, another takes over. [Distributed locks](/learn/distributed-locks) explains why the holder must also be *fenced*.

## Leaving politely

Most departures are planned, so say goodbye:

1. Report "not ready".
2. Wait a few seconds for lists to update.
3. Finish the requests in progress.
4. Leave the registry and exit.

Skip step 2 and every deployment produces a little burst of errors.

```quiz
Q: The service registry becomes unreachable. What should callers do?
- Refuse all requests
* Keep using the last list they had
- Assume every service is down
> Services are probably fine. Old information with ordinary retries keeps you running.
Q: A can't reach B, but C can. What does SWIM conclude?
- B is dead
* The problem is between A and B
- C is lying
> Asking others first avoids removing healthy machines because of one bad link.
```
