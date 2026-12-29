---
title: Architecture patterns
summary: Layers, hexagons, domains and events. How to arrange code so that it survives five years of change.
---
Boxes and arrows between servers get the attention. How code is arranged *inside* them decides how fast you can change anything.

## What good structure does

You want two things:

- **High cohesion**: things that change together live together.
- **Loose coupling**: changing one thing doesn't force you to change others.

A quick test: "we need a new payment provider". How many files change, and how many teams must agree?

## Layers

```text
presentation → application → domain → data
```

Each layer talks to the one below. It's familiar and a good start. Its weakness is that business rules end up depending on the database, and a small feature touches all four.

## Hexagonal (ports and adapters)

Put the business rules in the middle, knowing nothing of the outside. They define **ports**: "I need somewhere to save orders". **Adapters** plug in: PostgreSQL in production, memory in tests.

```text
        web ─►┌───────────┐─► PostgreSQL
        CLI ─►│   rules   │─► card provider
      queue ─►└───────────┘─► email
```

*Dependencies point inwards.* You can test rules in milliseconds and change providers without touching them. "Clean" and "onion" architecture are the same idea. For an app that only saves and shows forms, it's ceremony.

## Vertical slices

Arrange by feature, not by layer: everything for "refund an order" in one folder. Adding a feature means adding a folder. This works well inside a modular monolith.

## Domain-driven design

Most useful for complicated businesses. The ideas worth having:

- **Shared language.** Code uses the words the experts use. If they say "policy", there's no class called `ContractRecord`.
- **Bounded context.** An area where a word has one meaning. These make good [service boundaries](/learn/microservices).
- **Aggregate.** A group that must stay consistent, changed as a unit, such as an order with its lines. One transaction changes one aggregate.
- **Anti-corruption layer.** A translator at the edge, so an old system's strange model doesn't leak into yours.

## Styles for whole systems

| Style | Shape | Suits |
| --- | --- | --- |
| **Modular monolith** | One deployment, firm internal walls | Most products |
| **Microservices** | Many deployments, own data | Many teams |
| **Event-driven** | Parts react to events | Flows with many followers |
| **Pipeline** | Data through stages | Media, imports |
| **Plugin (microkernel)** | Small core with extensions | Editors, browsers, shops |
| **Space-based** | State in memory across nodes | Sudden extreme load |
| **Peer to peer** | No central server | File sharing, calls |
| **Serverless** | Functions on demand | Uneven or small loads |

Real systems mix them. A shop might be a modular monolith with a pipeline for images and events to the warehouse.

## Patterns that solve one problem

| Pattern | Use it when |
| --- | --- |
| **Strangler** | Replacing an old system bit by bit |
| **Backend for frontend** | Phone and web need different shapes |
| **Sidecar** | Adding features beside a service without changing it |
| **Ambassador** | A helper that handles calls to the outside |
| **Outbox** | Saving and publishing together |
| **Saga** | A process across services |
| **CQRS** | Reads and writes want different models |
| **Claim check** | A message is too large: send its address |
| **Bulkhead** | One failure mustn't use up everything |
| **Leader election** | Exactly one should act |
| **Valet key** | Direct, limited access to storage |
| **Materialised view** | A costly question asked often |
| **Competing consumers** | Sharing out queue work |

## Frontends at scale

- **Server-rendered** pages show quickly and work for search engines.
- **Single-page apps** feel quick after a slower start.
- **Static** pages are the fastest, and suit content that's the same for everyone.
- **Micro-frontends** let teams release parts of a page separately, at the cost of size and consistency. They're for very large organisations.

## Signs that structure is failing

- **Big ball of mud**: everything touches everything.
- **Distributed monolith**: many services, one release.
- **God service**: every request passes through it.
- **Shared database**: nobody dares change a column.
- **Golden hammer**: one favourite tool for every problem.
- **Early abstraction**: a flexible framework for the one case you have.

## Changing direction later

Structure should follow what you've learned, and you've learned the least at the beginning. So prefer choices that are cheap to change. Write the reasons down as short decision records. Add automatic checks (**fitness functions**) for what matters, such as "billing never imports from marketing", so that the walls stay up when you aren't looking.

```quiz
Q: Business rules call the PostgreSQL library directly. What does hexagonal design suggest?
- Switch to another database
* Rules define what they need, and an adapter provides it
- Put the rules in SQL
> With dependencies pointing inwards, rules can be tested alone and the database is replaceable.
Q: Your product has 6 engineers and unclear boundaries. Which style is the best bet?
- Microservices
* A modular monolith
- Peer to peer
> Moving a wall inside one program is a small change. Moving it between services is a project.
```
