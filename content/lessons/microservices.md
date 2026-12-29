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

```quiz
Q: Five engineers, one product, slow deployments. What should they try first?
- Split into eight services
* Speed up the build and tests, and tidy the module boundaries
- Add a service mesh
> Their problem is the pipeline. Splitting would add network failures and eight pipelines.
```
