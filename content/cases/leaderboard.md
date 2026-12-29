---
title: Game leaderboard
ask: Rank five million players live, and tell each one their exact position.
level: Intermediate
kind: Gaming
focus: Sorted sets, rankings
---
## What it must do

- Update a player's score after each game
- Show the top 100
- Show any player's rank and the people just above and below

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Score updates | 5M players × 10 a day × 3 for peak | 1,700 a second |
| Memory | 5M × 100 bytes | 500 MB |

Neither number is hard. The *question* is.

## Why a database struggles

```sql
SELECT count(*) FROM scores WHERE points > 48210;
```

"What's my rank?" means counting everyone above you. For a middling player that's 2.5 million rows, each time. An index finds the starting point but still has to count.

## The right structure

A **sorted set** keeps members in order and remembers how many sit beneath each branch, so it can work out a rank in about 20 steps instead of millions. Redis has one built in:

```text
ZADD board 48210 player:81        set a score
ZREVRANK board player:81          rank, counting from 0
ZREVRANGE board 0 99 WITHSCORES   the top 100
```

## The design

```sim leaderboard
Take the rankings down to see what they protect. Then bring them back.
```

The database holds each finished game, which is the truth. The sorted set holds the order, which can be rebuilt from it. If the set is lost, replay the scores and it's back within minutes.

## Ties

Two players with equal points should be ranked by who got there first. Fold time into the score: `points × 10¹⁰ + (10¹⁰ − seconds)`. Check the size, though. Redis scores are floating-point numbers, exact only up to about 9 × 10¹⁵, so this allows roughly 900,000 points.

## Weekly boards

Use one key per week, such as `board:2026-w14`, and let old ones expire. Starting a new week is then simply a new name, with no clearing at midnight.

## A hundred times bigger

One set of 500 million would be too large for a machine. Split by score range and keep a count for each range. A rank is then the counts above, plus the position inside. For most players, "top 12%" is enough anyway, and far cheaper.

## What breaks

- **Cheating.** Never accept a score from the player's device alone. Have the game server confirm it.
- **Everyone looks at the top 100.** Cache it for one second.

## What we traded

We keep scores in two places to make a slow question instant, and accept that they may differ for a moment.
