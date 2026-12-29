---
title: Estimating load
summary: Turn a vague "millions of users" into requests, bytes and machines in two minutes.
---
These rough sums are called **back-of-the-envelope** estimates. An estimate tells you which kind of problem you have. Being off by a factor of two is fine. Being off by a thousand means building the wrong thing.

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

## Know your units

| Unit | Bytes | Think of |
| --- | --- | --- |
| KB | 10³ | A short email |
| MB | 10⁶ | A photo |
| GB | 10⁹ | A film |
| TB | 10¹² | A laptop's disk |
| PB | 10¹⁵ | A large company's files |

Networks are measured in **bits**. A 10 Gb/s link carries 1.25 GB a second at best.

Typical sizes: a number is 8 bytes, a UUID 16, a tweet-sized text about 300, a database row 200 to 1,000, a phone photo 2 to 4 MB, and a minute of 1080p video around 40 MB.

## What one machine can do

These are cautious starting figures. Real ones depend on your work, so measure.

| Component | Rough capacity |
| --- | --- |
| App server | 1,000 requests a second |
| Relational database, simple reads | 10,000 a second or more |
| Relational database, writes | A few thousand a second |
| In-memory cache | 100,000 operations a second |
| Stream partition | Tens of MB a second |

## From load to machines

1. Take the peak, not the average: average × 2 to 5.
2. Divide by what one machine does at 60 to 70% busy.
3. Add enough that losing one, or one whole zone, still leaves you covered.

For 21,000 requests a second at 1,000 each: 21,000 ÷ 650 ≈ 33. Spread over three zones and able to lose one, you need 33 in the remaining two, so 17 a zone and **51 in all**. Surviving a zone failure adds half again to the bill.

## How much memory for a cache?

A rule of thumb is that 20% of items get 80% of the reads. If people view 100 million distinct items a day at 1 KB each, caching a fifth takes 20 GB. That fits in one machine, though you'd run two for safety.

## Worked example: a chat service

> 50 million daily users, 40 messages each, 200 bytes a message, kept for five years.

- **Messages:** 50M × 40 = 2 billion a day, or 23,000 a second, about 70,000 at peak.
- **Storage:** 2B × 200 bytes = 400 GB a day. Over five years that's 730 TB, and with three copies 2.2 PB.
- **Bandwidth:** 70,000 × 200 bytes = 14 MB a second. Tiny.
- **Connections:** if 20% are online together, 10 million sockets. At 50,000 a server that's **200 servers**.

The surprise is the last line. Bandwidth is nothing, storage needs sharding, and holding connections is what shapes the design.

## Check your answer

Work it out a second way, or compare with something known. If your estimate says a note-taking app needs more storage than YouTube, you've slipped a few zeros. Keep the units on every line, since most mistakes are bits against bytes or a day against a second.

```quiz
Q: An app gets 200 million requests a day. What peak should you plan for?
- About 200 a second
* About 7,000 a second
- About 200,000 a second
> 200M ÷ 86,400 ≈ 2,300 on average. Three times that for the peak is about 7,000.
Q: 5 million users each store 200 photos of 3 MB. How much is that before copies?
- 3 TB
- 300 TB
* 3 PB
> 5M × 200 = 1 billion photos. A billion × 3 MB = 3 × 10¹⁵ bytes, which is 3 PB.
```
