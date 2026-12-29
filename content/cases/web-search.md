---
title: Web search engine
ask: Find the ten best pages out of billions, in a third of a second.
level: Advanced
kind: Search
focus: Sharded index, ranking
---
## What it must do

- Answer in under 300 ms
- Put the best page first
- Notice new and changed pages

Fetching pages is covered in the [web crawler](/cases/web-crawler). This starts where that ends.

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Text | 10 billion pages × 10 KB | 100 TB |
| Index | About a third of the text | 33 TB |
| Shards | 33 TB ÷ 100 GB each | 330 |
| Searches | 1 billion a day ÷ 86,400, × 2 for peak | 23,000 a second |

Each search must look at all 330 shards, so 23,000 searches become millions of small ones.

## Interface and data

The index is a list for every word: which pages contain it, how often, and where. Pages are split over shards by page, not by word. Splitting by word would put "the" on one unlucky machine.

## The design

```sim web-search
Take one index server down. The other copies answer.
```

1. A cache answers popular searches.
2. The front service asks every shard for its best few.
3. It merges them and ranks the best few hundred again, more carefully.
4. Titles and text snippets are fetched for the ten winners only.

## Waiting for the slowest

If one shard in a hundred is slow, a question to 330 shards nearly always meets a slow one. So:

- Keep several copies of each shard, and ask a second when the first is late.
- Set a deadline. With 328 of 330 answers, reply anyway. Nobody will notice.

## Ranking in stages

Judging every match carefully is impossible, so filter in steps:

1. **Match.** Find pages with the words, using a cheap score such as BM25. Millions become thousands.
2. **Score.** Add signals known in advance, such as the quality of the page. Thousands become hundreds.
3. **Rerank.** Run a learned model on the last few hundred.

One famous advance signal is **PageRank**. A link is a vote, and votes from important pages count for more. It's computed by going round and round: give every page equal weight, pass each page's weight along its links, and repeat until the numbers settle. It takes dozens of rounds over the whole web, so it's a batch job, not something done per search.

## Fresh pages

Rebuilding 330 shards takes time, and news can't wait. Keep a small second index in memory for the last few hours, search both, and merge it into the large one regularly.

## What breaks

- **A sudden news event.** Millions ask the same thing. The cache saves you, with entries that last seconds for busy searches.
- **People gaming the ranking.** Pages made only to rank are a permanent fight. Mix many signals, and don't publish the weights.
- **A bad ranking change.** Try it on a small share of searches first and compare what people click.

## What we traded

Every search costs work on hundreds of machines. In return, any one of them can fail and the results stay almost the same.
