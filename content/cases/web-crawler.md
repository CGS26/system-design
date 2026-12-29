---
title: Web crawler
ask: Download a billion pages a month without getting stuck, repeating work or annoying anyone.
level: Intermediate
kind: Search
focus: Politeness, deduplication
---
## What it must do

- Start from some known pages and follow links
- Save each page
- Revisit pages that change
- Obey each site's rules

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Pages | 1B ÷ 2.6M seconds | 400 a second |
| Bandwidth | 400 × 100 KB | 40 MB a second |
| Storage | 1B × 100 KB | 100 TB a month |

400 a second isn't much. The trouble is that most of the time goes on waiting for other people's slow servers. At 2 seconds a page, you need 800 downloads open at once.

## The design

```sim web-crawler
Raise the traffic. The fetchers and the record database fill up together, so you must grow both.
```

It's a loop: take an address, fetch it, save it, find its links, add the new ones.

## Being polite

A thousand machines could knock a small site over by accident. So limit by **site**, not overall.

- Read `robots.txt` and follow it.
- Make one request at a time per site, with a pause between.
- Say who you are in the user agent, with a contact page.
- Slow down when a site slows down.

This shapes the waiting list, called the **frontier**. Give each site its own small queue, and a time when it may next be visited. A worker takes the site whose time has come, never two at once.

## Have we seen it?

**Same address.** Clean it first: lower-case the host and remove tracking parameters. Then check a Bloom filter. For 10 billion addresses at 1% error it needs about 12 GB, against 600 GB or more for the full list. An error only means skipping one page.

**Same content.** Many addresses show the same page. Compare a fingerprint of the text. SimHash gives *similar* fingerprints to similar pages, which catches copies that differ only by an advert.

## Traps

Some sites have endless pages, such as a calendar with a "next month" link forever. Limit depth and the number of pages per site, and cap file size and download time.

## How often to return

A news page changes hourly and an old manual never does. Start with a week. If the page changed, halve the wait. If not, double it.

## What breaks

- **A fetcher dies.** Its address returns to the queue after a timeout.
- **DNS is slow.** It's looked up for every site, so keep a cache of your own.
- **A page attacks you.** Treat everything as hostile, and block addresses inside your own network.

## What we traded

We go slower than we could on each site, and go wide across many sites instead.
