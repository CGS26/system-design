---
title: Personal blog
ask: Publish articles that load instantly, and stay online when one of them gets popular.
level: Beginner
kind: Content
focus: Static pages, CDN
---
## Words to know

- **Server**: a computer that answers requests.
- **Database**: where information is kept so it survives a restart.
- **CDN**: a network of computers around the world that keep copies of your files.

## What it must do

- Show a list of articles, and each article
- Let one person write and edit them

Reading should feel instant. Writing can be slow, because only you do it.

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Visits | 10,000 a day | About 1 every 9 seconds |
| Requests | 10,000 × 30 files each | 3.5 a second |
| Storage | 500 articles × 1 MB | 500 MB |

That's tiny. The cheapest server you can rent would manage it. The only real danger is a sudden crowd.

## The design

```sim blog
Take the app server down. Pages it builds fail, while files on the CDN still load.
```

1. A visitor asks the CDN for a page.
2. If the CDN has a copy, it replies at once.
3. If not, the app server reads the article from the database, builds the page and sends it.

## A better idea: build pages in advance

An article is the same for every reader, so why build it on each visit? Build every page **once**, when you press publish, and put the finished files on the CDN. Now no server or database is involved in reading.

This is a **static site**. It's faster, cheaper and has almost nothing to break or attack.

| | Built on each visit | Built in advance |
| --- | --- | --- |
| Speed | Depends on your server | As fast as the CDN |
| Sudden crowd | May fall over | Nothing changes |
| New article | Appears at once | Appears after a short build |
| Personal content | Easy | Needs a separate call |

## What if I want comments?

Comments change often, so they don't fit in a prebuilt page. Load them separately with a small request after the page appears. If comments break, the article still reads perfectly.

## What breaks

- **You delete an article by mistake.** Keep articles in version control or back up the database.
- **An old version keeps showing.** The CDN still has a copy. Tell it to refresh when you publish.

## What we traded

A new article takes a minute to appear, and in return the site survives any crowd.

```quiz
Q: Why does a static blog survive going viral?
- It has a bigger database
* The CDN serves finished files, so your own server does no work
- Fewer people read static sites
> The work was done once at publish time. Handing out copies is what a CDN is built for.
```
