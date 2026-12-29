---
title: Monoliths and microservices
summary: Split for teams, not for tidiness.
---
A **monolith** is one program you deploy as one piece. **Microservices** are many programs, each with its own data and its own releases.

Splitting turns function calls into network calls. They're thousands of times slower, and they can fail, time out and arrive twice. That's a steep price, so know what you're buying.

```sim microservices
Take the stock service down. One small service, and every order fails.
```

## Good reasons to split

- Several teams keep blocking each other's releases.
- One part needs very different scaling, such as video encoding.
- One part needs stricter security, such as card details.

## Poor reasons

- The code is messy. It'll be messy and remote.
- A large company does it. They have a team for running it.

A **modular monolith** is the sensible middle: one deployment with firm internal boundaries. If you later need to split, the seams are already there.

## Doing it well

- **Each service owns its data.** If two services share a table, they're one service with extra steps.
- **Split by business area**, such as orders or payments, not by layer.
- **Avoid long chains.** If A calls B calls C calls D, their latencies add and their availabilities multiply.
- **Prefer events** where an instant answer isn't needed.

An **API gateway** gives clients one entrance and handles sign-in and limits. A **service mesh** does encryption, retries and timeouts between services without code changes. Both are worth it at a certain size and a burden before it.

> **Remember:** the warning sign is a *distributed monolith*: many services that still have to be released together. It has the costs of both and the benefits of neither.

## Finding the boundaries

Good boundaries follow the business, not the technology. **Domain-driven design** calls each one a **bounded context**: an area where words have one meaning. "Product" to the catalogue is a name and photos. To the warehouse it's a weight and a shelf. Trying to share one `Product` between them creates endless coupling.

Test a proposed split with these questions:

- Can one team own it entirely?
- Can it be released alone?
- Does most work stay inside it?
- If it's down, can the others still do something useful?

If two services always change together, they're one service.

## Conway's law

> Organisations design systems that copy their own communication structure.

Four teams building a compiler will produce a four-pass compiler. So decide the teams and the services together. Splitting software without splitting the teams gives you the costs and none of the independence.

## How services talk

| Style | Example | Coupling in time |
| --- | --- | --- |
| Request and response | REST, gRPC | Both must be up |
| Command by queue | "Send this invoice" | Receiver can be down |
| Event | "Order was placed" | Sender doesn't know who listens |

A practical mix is to use calls when the user is waiting for the answer and events for everything that follows.

## Joining data you no longer share

Orders and customers are in different databases, and a page needs both. The options:

1. **Compose**: the gateway or a small service calls both and joins. Simple, and fine for a few items.
2. **Copy**: orders keeps its own copy of the customer's name, updated by events. Fast, slightly out of date.
3. **A read model**: a separate store built from everyone's events, shaped for the page. See [CQRS](/learn/event-driven).

Often the "duplicate" is right anyway. An invoice should keep the address as it was *at the time*.

## What you must have first

Without these, don't split:

- Automatic build, test and deployment for each service
- [Traces](/learn/observability) that follow a request across services
- Timeouts, retries and [circuit breakers](/learn/resilience) by default
- A way to find services and to manage secrets
- Clear ownership and someone on call for each

## Taking a monolith apart

Never rewrite everything at once. Use the **strangler** pattern:

1. Put a proxy in front of the old system.
2. Choose one piece with few connections that would benefit most.
3. Build it separately and move its data.
4. Send that traffic to the new service. Keep the way back open.
5. Repeat, and stop when it no longer pays.

Many teams stop halfway, happily, with a smaller monolith and a few services around it.

## Testing between services

Starting forty services on a laptop doesn't work. Use **contract tests**: each caller records what it expects, and the provider checks those expectations in its own build. You learn that you'd break someone before you release. There's more in [testing](/learn/testing).

```quiz
Q: Five engineers, one product, slow deployments. What should they try first?
- Split into eight services
* Speed up the build and tests, and tidy the module boundaries
- Add a service mesh
> Their problem is the pipeline. Splitting would add network failures and eight pipelines.
Q: Two services are always released together. What does that suggest?
- You need a service mesh
* They're really one service and should be merged
- You need more servers
> Independent release is the main benefit of a split. Without it you only have the network failures.
```
