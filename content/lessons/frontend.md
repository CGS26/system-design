---
title: The front end as a system
summary: Where pages are built, why bundles matter, how browsers cache, and what CORS really does.
---
Users don't experience your p99. They experience a white screen on an old phone in a lift. Half of system design happens after the response leaves your server.

## Where is the page built?

| Method | Built | Good for | Weak at |
| --- | --- | --- | --- |
| **Static** | Once, before release | Docs, blogs, marketing | Anything personal |
| **Server-side rendering** | On each request | Shops, news, search results | Costs server time |
| **Client-side** (single-page app) | In the browser | Tools behind a sign-in | Slow first view |
| **Incremental** | Static, refreshed now and then | Large catalogues | Slightly old pages |

Choose for each page, not for the whole site. A shop can have a static home page, server-built product pages and a client-side account area.

## Hydration, and how to do less

A page built on the server arrives as finished HTML. Then JavaScript loads and attaches behaviour to it. That step is **hydration**. Until it finishes, buttons look ready and may do nothing.

Ways to do less of it:

- **Islands.** Most of the page stays plain HTML. Only the interactive parts load code.
- **Server components.** Parts that never change in the browser send no code at all.
- **Streaming.** Send the header at once and the slow parts as they become ready, so one slow query doesn't hold up everything.

## What users feel

Google's **Core Web Vitals** measure three things. The targets apply to 75% of visits.

| Measure | Question | Good |
| --- | --- | --- |
| **LCP** | When did the main content appear? | Under 2.5 s |
| **INP** | How quickly does it react to a tap? | Under 200 ms |
| **CLS** | Does the layout jump about? | Under 0.1 |

Measure on real visitors' devices. Your laptop on office Wi-Fi is the best case, not the typical one.

## The weight of code

A megabyte of JavaScript costs more than a megabyte of images. It has to be downloaded, read and *run*, all on the user's processor.

- **Code splitting**: load each page's code when it's needed.
- **Tree shaking**: leave out functions nobody calls.
- **Set a budget**, such as 150 KB compressed for the first view, and fail the build above it.
- **Question outside scripts.** Chat widgets and trackers are often heavier than your own app.

For images, send the size that's needed in a modern format, and always state width and height so the page doesn't jump.

## Caching files forever

Give each file a name that includes a hash of its contents, such as `app.9f3c1.js`. It can then be cached for a year, because a change creates a new name. The HTML that points to it is checked every time.

```http
app.9f3c1.js    Cache-Control: public, max-age=31536000, immutable
index.html      Cache-Control: no-cache
```

One trap: a user who has the old page open asks for an old file after you deploy. Keep old files for a few days.

## Data on the client

Treat server data in the browser as a [cache](/learn/caching), because that's what it is. It needs a key, an age and a way to be refreshed. Libraries such as TanStack Query and SWR show the old value at once and fetch a new one behind it.

**Optimistic updates** show the result before the server confirms. The heart turns red immediately. If the request fails, put it back and say so. Use this for likes, never for payments.

Avoid **waterfalls**, where one request must finish before the next can start. Four in a row at 100 ms is 400 ms of nothing. Ask in parallel, or combine them on the server with a [backend for frontend](/learn/proxies).

## CORS, finally explained

Browsers stop a script on one site from *reading* responses from another, unless the other site agrees. An **origin** is scheme, host and port together, so `https://app.shop.com` and `https://api.shop.com` are different.

**CORS** is how a server agrees:

```http
Access-Control-Allow-Origin: https://app.shop.com
Access-Control-Allow-Credentials: true
```

For anything beyond simple requests, the browser first asks permission with an `OPTIONS` request, the **preflight**. Let browsers cache the answer with `Access-Control-Max-Age`.

Three things people get wrong. CORS protects *users*, not your API, and any script outside a browser ignores it. Copying back whatever origin asks, with credentials allowed, switches the protection off. And a "CORS error" often hides a plain 500 from a server that forgot the header on its error pages.

## Offline and in the background

A **service worker** is a script that sits between the page and the network. It can answer from a cache, queue work while offline and receive push messages. Give yourself a way to switch it off, because a broken one keeps serving the broken version.

## Everyone, everywhere

- **Accessibility**: real buttons and links, labels, enough contrast, everything reachable by keyboard.
- **Internationalisation**: keep text out of code, let words grow by a third, support right-to-left, and format dates and money by locale.
- **Unicode**: store UTF-8 everywhere. What a person calls one character may be several inside, so never cut text at a byte.

These are cheap at the start and painful later.

> **Remember:** the quickest request is the one you don't make, and the quickest code is the code you don't send.

```quiz
Q: A page looks finished after one second but its buttons do nothing for three more. Why?
- The CDN is slow
* The JavaScript is still loading and hydrating
- The database is overloaded
> The HTML came from the server. The behaviour arrives with the code, so send less of it.
Q: Your API allows only your own site through CORS. Can someone still call it from a script on their server?
* Yes, because only browsers enforce CORS
- No, they'd be blocked
> CORS protects people using browsers. Your API still needs sign-in and rate limits.
```
