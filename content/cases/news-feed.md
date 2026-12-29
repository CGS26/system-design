---
title: News feed
ask: Show each person recent posts from everyone they follow, in under 200 ms.
level: Intermediate
kind: Social
focus: Fan-out, hot keys
---
## What it must do

- Publish a post, with media
- Read a feed of people you follow, newest first
- Follow and unfollow

The feed must load quickly. It's fine if a post takes a few seconds to appear.

## The numbers

With 50 million daily users, 40 feed reads and half a post each:

| Quantity | Working | Result |
| --- | --- | --- |
| Feed reads | 50M × 40 ÷ 86,400 × 3 | 70,000 a second at peak |
| New posts | 25M ÷ 86,400 × 3 | 870 a second at peak |
| Feed writes, if copied to followers | 870 × 200 followers | 174,000 a second |

That last row is the whole problem.

## Interface and data

```http
POST /posts          { "text": "…", "media": ["m_81"] }
GET  /feed?cursor=…  → { "items": […], "next": "…" }
```

- `posts(id, author, text, created)`, sharded by author
- `follows(follower, followee)`, indexed both ways
- `feed:{user}` in the cache: the latest 500 post IDs

## Push or pull?

**Pull**: when Ana opens the app, fetch recent posts from all 400 people she follows and merge them. Writing is cheap. Reading is slow, and reading is what happens most.

**Push**: when Ben posts, add the post's ID to each follower's feed. Reading becomes a single lookup. But a singer with 80 million followers causes 80 million writes.

**Do both.** Push for ordinary accounts. For the few with huge followings, don't push. Merge their recent posts in when someone reads.

```sim news-feed
Take the writers down. Feeds still load, just without new posts.
```

## Details that matter

- Feeds hold **IDs, not posts**. Edits and deletions then need no fan-out, and each post is cached once.
- Only push to people **active in the last few weeks**. Rebuild a feed when someone comes back.
- **Unfollow** filters when reading, and cleans up later.
- Page by cursor, so new posts don't shift the list.

## Ranking

A ranked feed splits in two. First gather a few hundred candidates, using everything above. Then score them with a model and sort. Keep them separate, so that if scoring is slow you can fall back to newest first.

## What breaks

- **Fan-out falls behind.** Posts arrive late and nothing is lost. Watch the age of the oldest job.
- **Feed cache lost.** Rebuild by pulling. It's slow, so bring users back gradually.
- **One post goes viral.** Its cache key gets hot. Copy it to several keys, or hold it briefly in each app server's memory.

## What we traded

We store the same ID in hundreds of feeds and accept a few seconds' delay in return for a feed that opens instantly.
