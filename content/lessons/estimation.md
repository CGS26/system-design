---
title: Estimating load
summary: Turn a vague "millions of users" into requests, bytes and machines in two minutes.
---
An estimate tells you which kind of problem you have. Being off by a factor of two is fine. Being off by a thousand means building the wrong thing.

## Four steps

Take a photo app with 10 million daily users. Each views 60 photos and uploads 2.

1. **Requests.** 10M × 62 ÷ 86,400 ≈ 7,200 a second on average. At three times that for peak, about 21,000.
2. **Mix.** 60 to 2 is 97% reads. Caching will do most of the work.
3. **Storage.** 20M uploads × 1.5 MB = 30 TB a day. With three copies that's about 33 PB a year, which rules out a database for the images.
4. **Bandwidth.** 21,000 × 1.5 MB ≈ 31 GB a second at peak. That needs a CDN.

Two minutes of arithmetic has already chosen an object store, a CDN and a cache.

## Shortcuts

- A day is about 100,000 seconds. So **1 million a day is about 12 a second**.
- A thousand times a million is a billion. Count the zeros, then the digits.
- 1 KB × 1 billion rows = 1 TB.
- Round 86,400 to 100,000 and 365 to 400. The errors partly cancel.

Try your own numbers in the [estimator](/estimate), which shows its working.

> **Remember:** say each assumption out loud. "I'll assume each user opens it five times a day" invites a correction early, when it's cheap.

```quiz
Q: An app gets 200 million requests a day. What peak should you plan for?
- About 200 a second
* About 7,000 a second
- About 200,000 a second
> 200M ÷ 86,400 ≈ 2,300 on average. Three times that for the peak is about 7,000.
```
