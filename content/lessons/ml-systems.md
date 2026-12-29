---
title: Machine learning systems
summary: Recommendations, fraud checks and rankings. The model is the small box in the middle.
---
A model is a function that was learned rather than written. Around it you need a lot of ordinary engineering, and that's where most projects struggle.

## The whole loop

```text
events → features → training → registry → serving → predictions
  ▲                                                     │
  └──────────────── what users did next ◄───────────────┘
```

There are two systems. **Training** is a large [batch job](/learn/batch-and-stream) that runs now and then. **Serving** answers in milliseconds, all day.

## Three ways to serve

| Way | How | Good for | Weakness |
| --- | --- | --- | --- |
| **Batch** | Compute for everyone overnight, store it | Weekly picks, emails | Can't react to today |
| **Online** | Compute at the request | Search, fraud, ads | Must be quick |
| **Streaming** | Update as events arrive | Feeds, trends | More parts |

Try batch first. A table of `user → 50 items` is trivial to serve and hard to break.

## Features, and the skew that ruins them

A **feature** is an input: "purchases in the last 30 days". Trouble starts when training computes it one way (SQL in the warehouse) and serving another (code in the app). The model then sees different numbers in real life than in its lessons. This is **training-serving skew**, and nothing crashes. It just quietly performs badly.

A **feature store** defines each feature once and provides two things: a large history for training, and the latest values for serving in a few milliseconds.

The second trap is **leaking the future**. If you train on "was this order refunded?" to predict fraud, the model uses knowledge it won't have at the time. Build each training row using only what was known *at that moment*.

## Recommendations, end to end

You can't score 100 million items in 100 ms. So narrow it in stages:

1. **Find candidates** (100 million → 1,000). Several cheap sources: similar users, similar items by [nearest vector](/learn/nosql), popular nearby.
2. **Rank** (1,000 → 100). A heavier model predicts how likely you are to click, watch or buy.
3. **Rerank** (100 → 20). Variety, freshness, business rules, remove what's been seen.

Search and advertising use the same funnel.

**Cold start.** A new user has no history: use popular items, location, or ask. A new item has none either: use its description, and give it a small guaranteed audience.

**Exploring.** If you show only what you already think is best, you never learn otherwise. Keep a few percent for trying things.

## Two-tower models

One network turns a *user* into a vector and another turns an *item* into one, trained so that good matches are close. Item vectors are computed in advance and put in a vector index. At request time you compute one user vector and look up its neighbours. That makes the first stage quick.

## Keeping it fast

- Use the smallest model that's good enough.
- Shrink it: **quantise** to smaller numbers, or **distil** a large one into a small one.
- **Batch** requests that arrive within a few milliseconds.
- Cache predictions for popular inputs.
- Have a **fallback**: if the model doesn't answer in 50 ms, show best-sellers.

## Is it better?

Good results on old data are necessary and not sufficient.

1. **Offline**: test on *later* data than you trained on, not a random slice.
2. **Shadow**: run on real traffic and compare, without using the answers.
3. **A/B test**: give it to a share of users, and measure what the business cares about.

Decide beforehand how long the test runs and what counts as a win. Stopping as soon as it looks good fools you often.

## It decays

The world moves. This is **drift**. New products, seasons and habits make yesterday's lessons wrong. Watch the inputs' distribution, the predictions' distribution, and real outcomes when they arrive. Retrain on a schedule, and let a new model go live only if it beats the current one.

**Feedback loops** are subtler. The model shows certain things, people click what they're shown, and that becomes the training data. Record what was shown and in which position, and correct for it.

## Reproducibility

For each prediction, be able to say which model version, trained on which data, with which code and features. A **model registry** keeps this, and makes rolling back as simple as with code.

## Fairness

Models learn past decisions, including unfair ones. Check results separately for different groups. For decisions about loans, jobs or care, keep a person involved and be able to explain the outcome. In many places the law requires it.

## Do you need one?

Start with a rule. "Show best-sellers in this category" is hard to beat, takes a day, and gives you a baseline. Add a model when the rule stops improving and you have the data.

```quiz
Q: A model does very well in tests and poorly in production, with no errors. What do you check first?
- The server's CPU
* Whether features are computed the same way in training and serving
- The programming language
> Training-serving skew fails silently. Record the features used in production and compare them.
Q: Why not run the best ranking model on every item?
- It would be inaccurate
* Scoring millions of items per request is far too slow
- Items change
> Cheap steps narrow millions to about a thousand, then the expensive model orders those.
```
