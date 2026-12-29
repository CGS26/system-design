---
title: Feeds, recommendations and ads
summary: How to choose ten items from ten million in 200 ms, run an ad auction, and count clicks honestly.
---
A feed, a shop's "you may also like" and an ad slot are the same problem. There are millions of candidates, ten places, and a fifth of a second.

## The funnel

Scoring ten million items with a good model is impossible in the time. So narrow them in stages, each more careful than the last.

| Stage | From | To | Time |
| --- | --- | --- | --- |
| **Retrieve** | 10,000,000 | 1,000 | 30 ms |
| **Rank** | 1,000 | 100 | 60 ms |
| **Re-rank** | 100 | 10 | 10 ms |

**Retrieve** uses several cheap sources at once: people you follow, items like those you bought, what's popular nearby. It should miss little, and may include rubbish.

**Rank** uses a real model to predict what you'd do with each item: tap, buy, hide.

**Re-rank** looks at the list as a whole. No three posts in a row from one person, nothing already seen, something new now and then.

An item lost in the first stage can never be shown, however good the ranking is. When results are poor, look there first.

## Finding similar things

- **Collaborative filtering**: people who bought this also bought that. Needs no understanding of the items.
- **Content-based**: similar text, pictures or topics. Works for new items.
- **Two towers**: one model turns people into vectors, another turns items into vectors, and near ones match. Item vectors are calculated ahead of time and found with [vector search](/learn/search).

**Cold start** is the problem of new people and new items with no history. For people, ask for a few interests or show what's popular. For items, give each a small amount of guaranteed showing and see.

## What are you optimising?

If you rank by taps, you get headlines that beg for taps. Combine several predictions:

```text
score = 1 × P(tap) + 5 × P(share) + 8 × P(buy) − 40 × P(hide)
```

The weights aren't a technical detail. They *are* the product, so the people responsible for the product should choose them. Also watch slow measures, such as whether people come back next month.

There's a trap in the data. People tap what's shown first because it's first. If you train on that, the model learns its own past choices. Show a small share in random order to keep learning what's true.

## Building the feed

Prepare lists when somebody posts, or when somebody reads? Most systems mix them: push to normal followers, pull for accounts with millions. The [news feed case](/cases/news-feed) works it through.

Keep a snapshot of the ranked list for each session, so that page two doesn't repeat items from page one.

Always have a fallback. If the ranking service takes more than 150 ms, show recent or popular items. Nobody notices a slightly worse feed. Everybody notices an empty one.

Try a feed under load:

```sim news-feed
```

## The ad auction

Each time a page loads, advertisers compete. The highest bid doesn't simply win:

```text
value = bid per tap × chance of a tap × quality
```

An ad that pays $1 and gets tapped 5% of the time earns more than one that pays $3 at 1%. In a **second-price** auction, the winner pays just enough to beat the next one. That lets advertisers bid what a tap is truly worth to them. Many exchanges have moved to **first-price**, where you pay what you bid.

In **real-time bidding**, the auction is held between companies. Outside bidders have about 100 ms to answer, and late answers are ignored. Everything near this path lives in memory.

## Budgets

An advertiser with $100 a day shouldn't spend it by 9 a.m. **Pacing** spreads it over the day by entering fewer auctions.

A hundred servers each approve ads against one budget. Asking a central counter each time is too slow. Hand each server a small slice, such as 50 cents, and let it ask for more. Slight overspending is normal, and usually the ad company carries the cost.

**Frequency caps**, such as three views for each person a day, need a fast counter for every person and ad. A small mistake is harmless, so approximate counts will do.

## Counting clicks

Clicks are billed, so this is accounting, not analytics.

1. The click goes to a small service that writes to a [stream](/learn/event-streams) and redirects at once.
2. A stream job removes duplicates by click ID and counts by ad and minute.
3. Live numbers feed dashboards and budgets.
4. A nightly job counts again from raw events. *That* number goes on the invoice.

A click must be matched to the view before it, perhaps hours earlier, and to a purchase days later. That's **attribution**, and it needs late events to be handled well.

**Click fraud** is constant. Rivals and bots click to waste money or to earn it. Filter fast patterns live, look for subtle ones later, and refund what you find.

## Testing changes

You can't judge a ranking by looking at it. Run an A/B test: split people at random, fix the main measure in advance, and wait long enough to cover full weeks. New things get attention just for being new, so an early win often fades.

## When there's nothing to go on

A new person has no history, and a new item has no clicks. This is the *cold start problem*, and it appears on both sides.

- **New person.** Show what's popular where they live, ask them to pick a few interests, and learn quickly from the first clicks.
- **New item.** Judge it by its contents, such as words, pictures and maker, and place it near similar things. Then give it a small guaranteed audience.

That guarantee matters. A system that only shows proven items never discovers better ones. Keep a few percent of places for exploring. A *multi-armed bandit* does this by itself: it tries everything a little, and moves people towards whatever is working.

## Being fair to people

Let people see why something is shown, hide it, and switch to a simple order by time. Several countries require some of this. Personal profiles need consent. And check who the system *doesn't* show, since models copy the unfairness in their data.

> **Remember:** narrow in stages, choose the goal with care, always have a fallback, and count money twice.

```quiz
Q: A great new item never appears, and the ranking model scores it highly when asked. Where's the problem?
- The model is too small
* Retrieval never offers it as a candidate
- The page is cached
> The ranker only sees what the first stage passes on.
Q: Ad A bids $2 with a 1% chance of a tap. Ad B bids $0.50 with 6%. Which is worth more to show?
- A, it bids four times as much
* B, at 3 cents a view against 2
- They're equal
> $2 × 1% is 2 cents. $0.50 × 6% is 3 cents.
```
