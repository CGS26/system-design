---
title: Putting it together
summary: A repeatable method for any design question, at work or in an interview.
---
You know the parts. This is how to assemble them without freezing at a blank page.

## The method

1. **Narrow it.** Three features, three quality targets. Say what you're leaving out.
2. **Size it.** Requests, storage, bandwidth, and the balance of reads to writes.
3. **Define the edges.** The API calls and the main tables. This settles most arguments.
4. **Draw the simplest version.** Trace one read and one write through it.
5. **Break it.** Multiply the traffic by ten. What fails first? Fix that. Repeat.
6. **Kill things.** Remove each part in turn. What do users see?
7. **Say what you traded.** Every choice cost something. Name it.

Steps 5 and 6 are what the [playground](/playground) is for.

## Watch a design grow

| Users | Bottleneck | Change |
| --- | --- | --- |
| 1,000 | None | One server, one database |
| 100,000 | App CPU | Load balancer and several stateless servers |
| 1 million | Database reads | Cache, then replicas. CDN for files |
| 10 million | Slow work in requests | Queues and workers |
| 50 million | Database writes | Shard by user |
| 100 million | Distance, team size | Regions, separate services |

Each row fixes the problem in front of it. Nobody starts at the bottom.

## In an interview

- Think aloud. Silence can't be marked.
- Offer two options and choose one: "A queue would be quicker to respond but the user sees a delay. I'd take that, because…"
- When you don't know, say so and reason from what you do know.
- Name your design's weakest point before you're asked.

## Mistakes to avoid

- Drawing boxes before asking any questions
- Naming products instead of needs: say "a log I can replay", then "such as Kafka"
- Sharding at 100 requests a second
- Never mentioning failure

Now try [the big one](/playground?challenge=the-big-one), then a [timed interview](/practice).

## A full walk through

*"Design a service where people share photos with followers."*

**Narrow (5 minutes).** Post a photo, follow someone, see a feed. Leave out messages, stories and search. Targets: feed in 300 ms at p99, a posted photo is never lost, new posts may take a few seconds to appear.

**Size (5 minutes).** 10 million daily users. 60 views and 2 uploads each. About 21,000 requests a second at peak, 97% reads. 30 TB of photos a day.

**Edges (5 minutes).**

```http
POST /photos            → an upload address, then the photo's ID
POST /follows           { "user": "u_9" }
GET  /feed?cursor=…     → photos, newest first
```

Tables: `users`, `follows(follower, followee)`, `photos(id, owner, created, path)`.

**Simplest version (5 minutes).** App servers, one database, an object store with a CDN. The feed is a query over the people you follow. Trace an upload, then a feed.

**Break it (15 minutes).**

- *The feed query is the first to fail.* It joins hundreds of accounts on every view. So build each feed in advance: when someone posts, a worker adds the photo's ID to each follower's list in a cache.
- *Someone has 50 million followers.* Don't copy theirs. Merge them in when reading.
- *The database fills with follows and photos.* Shard by user.
- *Resizing slows uploads.* Move it to a queue.

**Kill things (5 minutes).** Cache lost: feeds rebuild from the database, slowly, so limit how many at once. Workers down: new posts appear late. One shard down: its users can't post.

**Trades (2 minutes).** We store each post's ID many times to make reading quick, and accept a few seconds' delay.

Notice how each part appears because something specific broke. The [news feed case](/cases/news-feed) goes further.

## Questions you'll be asked, and what they want

| Question | They want to hear |
| --- | --- |
| "What if traffic grows ten times?" | Which part fails first, with a number |
| "What if this dies?" | What the user sees, and how you recover |
| "Why not use X?" | A fair comparison, not a defence |
| "How would you know it's broken?" | Two or three specific measures and an alert |
| "How do you ship this?" | Steps that can be reversed |
| "What would you do differently with more time?" | Self-awareness about the weak spot |

## Writing it down at work

An interview ends in 45 minutes. At work, the result is a **design document**. A structure that works:

1. **Problem**, and why now
2. **Goals and non-goals**
3. **Proposed design**, with one diagram
4. **Alternatives**, and why not
5. **Risks and open questions**
6. **Rollout, measurement and rollback**

Two to six pages. The section people read most closely is *alternatives*, because it shows whether you looked.

## A checklist before you say "done"

- Each number has a source or a stated assumption
- The busiest path fits in the time budget
- No single failure stops everything, or you've said why that's acceptable
- Every remote call has a timeout
- Anything that can be sent twice is safe to receive twice
- Each piece of data has one owner
- You know who can see what, and check it
- There's a way to notice, and a way to go back
- You know roughly what it costs each month
- You could explain it to a new colleague in five minutes

## How to keep getting better

- Take a product you use, and design it for 20 minutes. Then compare with a [case study](/cases).
- Read public incident reports. They show what designs do on their worst day.
- When you meet a system at work, ask why it is as it is. There's usually a reason, and sometimes it's no longer true.

```quiz
Q: What most often separates strong answers from average ones?
- Knowing more products
* Explaining what each choice gives up
- Drawing more boxes
> Anyone can add a cache. Saying what happens when it's stale, and why that's fine here, shows you understand it.
```
