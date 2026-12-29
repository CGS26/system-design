---
title: Ride hailing
ask: Match a rider with a nearby driver in seconds, while every car keeps moving.
level: Harder
preset: ride-hailing
focus: Location search, matching
---
## What it must do

- Drivers report their position
- Riders see nearby cars and request a trip
- Each trip gets exactly one driver, and each driver one trip

Matching should take under five seconds. Locations may be a few seconds old. Double-booking a driver isn't acceptable.

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Position updates | 1M drivers ÷ every 4 seconds | 250,000 a second |
| Trip requests | 20M a day × 3 for peak | 700 a second |
| Position data | 1M × 100 bytes | 100 MB |

The writes are huge and the current data is tiny. It fits in memory. The simulation shows one large region rather than the whole world.

## Finding nearby cars

"Within 2 km" is awkward for an ordinary index, which sorts by one thing at a time. The answer is to divide the map into cells and give each a code.

| Method | Idea |
| --- | --- |
| Geohash | Nearby places usually share a prefix |
| Quadtree | Split a cell into four when it gets crowded |
| H3 | Hexagons, so all neighbours are the same distance away |

Keep `cell → drivers` in memory. To search, look in the rider's cell and the ones around it. Always include neighbours, since the closest car may be just across a line.

## The design

```sim ride-hailing
Take the matching workers down. Positions keep flowing while requests wait.
```

Positions are kept only in memory, and each update replaces the last. If they're lost, the next round arrives in four seconds. A sampled copy goes to a stream for later analysis. **Trips** go in the relational database, because they involve money.

Split the memory by **city or cell**, not by driver, so that one search asks one machine.

## Matching without double-booking

Two riders may be offered the same driver at the same moment. Claim the driver atomically:

```sql
UPDATE drivers SET state = 'offered', trip_id = 91, offer_expires = now() + interval '10 seconds'
WHERE id = 7 AND state = 'free';
```

If no row changes, someone else got there first, so try the next driver. If the offer expires, the driver is free again.

Rather than matching each rider at once, collect requests for a couple of seconds and match the group together. Slightly slower for one person, shorter waits on average.

## A trip is a state machine

`requested → offered → accepted → arrived → riding → finished → paid`

Write down which changes are allowed and refuse the rest. Phones lose signal and repeat themselves, so each change has to be idempotent.

## What breaks

- **A stadium empties.** One cell gets very hot. Split it into smaller ones, and raise prices to bring drivers in.
- **A memory node dies.** A few seconds of empty map, then it refills by itself.
- **A phone goes silent.** Mark the driver unavailable after a few missed updates.

## What we traded

Positions are fast and disposable. Trips are slower and safe. Treating the two the same would have made both worse.
