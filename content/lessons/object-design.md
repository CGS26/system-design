---
title: Low-level design
summary: Classes, SOLID and the design patterns worth knowing, using a parking lot and a rate limiter.
---
High-level design decides which boxes exist. **Low-level design** decides what's inside one: classes, methods and how they fit together. Some interviews are only about this. "Design a parking lot" is the famous one.

## A method that works

1. **Ask what it must do.** Which vehicles? Is payment included? One entrance or several?
2. **List the nouns.** They become classes: lot, spot, vehicle, ticket.
3. **List the verbs.** They become methods: park, leave, pay.
4. **Find what will change.** Put that behind an interface.
5. **Walk through one case out loud**, then a failure.
6. **Ask what happens when two people do it at once.**

## A parking lot

```text
ParkingLot
  park(vehicle)  -> Ticket, or "full"
  leave(ticket)  -> amount to pay
    has many  Spot       size, taken
    uses      Pricing    price(ticket, now)
Ticket        id, spot, enteredAt
```

This is a **class diagram** in plain text. In UML, a filled diamond means "is part of" and an open arrow means "is a kind of". Few people check the notation. They check whether each class has one clear job.

The interesting part is two cars arriving at once for one spot. Finding a free spot and taking it must be a single step, through a lock or a database update that only succeeds when the spot is still free:

```sql
UPDATE spots SET ticket_id = :t WHERE id = :s AND ticket_id IS NULL;
```

If that changes no rows, someone was faster. Try the next spot.

## SOLID, in plain words

| Letter | Idea | You're breaking it when |
| --- | --- | --- |
| **S**ingle responsibility | One reason to change | A class both calculates and sends email |
| **O**pen/closed | Add behaviour without editing old code | Each new type adds a branch to a long `if` |
| **L**iskov substitution | A subtype works wherever its parent does | A `Penguin` throws an error from `fly()` |
| **I**nterface segregation | Small interfaces | Classes implement methods they don't need |
| **D**ependency inversion | Depend on an interface, not a detail | Business rules import a database driver |

These are guides, not laws. An interface with one implementation and no prospect of a second is just more to read.

## Patterns worth knowing

| Pattern | What it does | Where you've seen it |
| --- | --- | --- |
| **Strategy** | Swap one algorithm for another | Balancing by turns or by fewest requests |
| **Factory** | One place decides which class to create | Choosing a payment provider by country |
| **Observer** | Tell everyone interested | Events and webhooks |
| **Decorator** | Wrap something to add behaviour | Middleware: logging, sign-in, limits |
| **Adapter** | Make one interface look like another | Wrapping an outside library |
| **State** | Behaviour depends on the current state | An order that's paid, sent or returned |
| **Command** | Turn an action into an object | Undo, job queues |
| **Singleton** | Exactly one instance | Configuration, connection pools |

Be careful with singletons. They're global variables with better manners. They hide what a class depends on and make tests interfere with each other. Create one object at startup and pass it in instead.

Notice how many of these return at a larger scale. A message queue is Command, publish and subscribe is Observer, and a [sidecar](/learn/containers) is Decorator.

## State machines

Whenever something has a status, draw the allowed moves:

```text
created -> paid -> packed -> sent -> delivered
   |        |
   v        v
cancelled  refunded
```

Then refuse every other move in one place. This prevents a whole family of bugs, such as sending a cancelled order. Compare that with four separate true-or-false fields, which allow sixteen combinations, most of them nonsense.

## Composition over inheritance

Suppose you have `Car`, then `ElectricCar`, then `ElectricRentalCar`. Each new quality multiplies the classes. Give a car a power source and a rental plan instead, as parts that can be combined.

A handy test: "is a" may be inheritance, "has a" is composition. When unsure, choose composition.

## Example: a rate limiter

Interviewers like this because it joins both levels. Start with the interface:

```js
class Limiter {
  constructor(rule, store, clock) { Object.assign(this, { rule, store, clock }); }
  allow(key) { return this.rule.check(this.store, key, this.clock.now()); }
}
```

- `rule` is a Strategy: token bucket or sliding window.
- `store` may be memory in tests and Redis in production.
- `clock` is passed in, so a test can jump ahead an hour instantly.

Now ask about two requests at once. The check and the update must be one step, so in Redis it becomes a small script. The [rate limiting lesson](/learn/rate-limiting) covers the algorithms.

## What gets good marks

- Questions before classes
- Names that a colleague would guess
- One example followed from start to finish
- Something said about concurrency, without being asked
- Knowing what you left out, and why

Other favourites to practise: a lift, a vending machine, a chess game, a library, splitting bills among friends, and an LRU cache.

> **Remember:** find what's likely to change and hide it behind a small interface. Leave everything else simple.

```quiz
Q: Prices will soon differ for weekends, members and events. What do you do?
- Add three true-or-false settings to ParkingLot
* Put pricing behind an interface, with one class for each rule
- Make a subclass of ParkingLot for each price
> Pricing is what changes, so it gets its own interface. That's the Strategy pattern.
Q: An order has the fields isPaid, isSent and isCancelled. What's the risk?
* Impossible combinations, such as cancelled and sent
- It uses too much memory
- None
> One status with a list of allowed moves makes those combinations impossible.
```
