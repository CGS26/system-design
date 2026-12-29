---
title: Stock exchange
ask: Match buyers and sellers in strict order, in microseconds, and prove it afterwards.
level: Advanced
kind: Money
focus: Ordering, determinism
---
## What it must do

- Accept, change and cancel orders
- Match by best price, then by who came first
- Publish trades and prices to everyone fairly
- Rebuild any moment of the day exactly

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Orders | 1B ÷ 23,400 seconds of trading | 43,000 a second |
| Peak | 5 times that | 215,000 a second |
| Time allowed | | Tens of microseconds |

A trip across a data centre takes around 500 microseconds. So matching **can't** involve a database, or any other machine. That rules out nearly everything else in this course.

## The surprising answer: one thread

Matching for one share must happen in strict order, so extra threads would only wait for each other. A single thread, with everything in memory and no locks, can process millions of simple operations a second. Scale by giving different shares to different machines.

## The order book

For each share, keep two sorted lists of prices: buyers from the highest, sellers from the lowest. Each price holds a first-come, first-served queue.

A buy at 101 meets sellers at 100 first, then 101. Whatever isn't filled waits in the book. Prices are whole numbers of the smallest unit, never floating point.

Keep a direct pointer from each order ID to its place, because most orders are cancelled and cancelling must be instant.

## The design

```sim stock-exchange
Ordinary servers, to show the shape. A real matching engine is far faster.
```

1. **Gateways** check the format, limits and the trader's funds.
2. **The sequencer** gives every order a number. This is the moment that decides who was first.
3. **The matching engine** handles them in that order.
4. **Outputs** go to the ledger, the price feed and the audit log.

## Deterministic replay

The engine uses no clock, no random numbers and no outside calls. Its only input is the numbered sequence. So the same input **always** produces the same output, which gives you three things for free:

- **Failover.** A second engine reads the same sequence and stays identical, ready to take over.
- **Recovery.** Load last night's snapshot and replay.
- **Proof.** Show a regulator exactly why a trade happened.

If a rule needs the time, the sequencer writes the time *into* the sequence.

## Not losing orders

Before the engine's results are released, the sequenced order must be on more than one machine. Copy it over a very fast network to a standby's memory. Waiting for a disk every time would be too slow, so writes to disk are grouped.

## Fairness

Publish prices to everyone at once, using multicast. Some exchanges even give every customer the same length of cable.

## What breaks

- **A faulty trading program.** Cap order rates, and halt a share when its price moves too far too quickly.
- **The sequencer dies.** The standby must be certain the old one has stopped. Two sequencers would mean two histories.
- **A slow pause.** Garbage collection for 10 ms is an outage here. Reserve all memory at the start.

## What we traded

We gave up flexibility and easy scaling, and got speed, strict order and a perfect record.

```quiz
Q: Why not add threads to match one share faster?
- Threads use too much memory
* Orders must be handled strictly one after another, so threads would only wait
- Exchanges ban threads
> The work is a sequence by nature. Removing coordination is what makes it fast.
```
