---
title: Content delivery networks
summary: Put files near people and your servers barely notice them.
---
A CDN is a cache with hundreds of locations. A user in Nairobi gets your logo from Nairobi instead of Frankfurt. It saves distance, bandwidth and load on your own servers.

```sim cdn-origin
Take the CDN's file store down. Most files still arrive, because the edge has copies.
```

## What to put on it

| Content | Approach |
| --- | --- |
| Scripts, styles, fonts | Hash in the filename, cached for a year |
| Images and video | The same, resized near the edge |
| Public pages | Cache for seconds or minutes |
| API responses that are the same for everyone | A short cache, even one second, helps a lot |
| Anything personal | Don't cache at the edge |

One second sounds pointless. At 10,000 requests a second, it turns 10,000 trips to your servers into one per location.

## Updating files

Purging works but takes time and can be missed. Changing the name can't fail:

```http
GET /assets/app.8f3c2a.js
Cache-Control: public, max-age=31536000, immutable
```

When the content changes, so does the hash, so the page asks for a new file. Old pages keep working with the old one.

`stale-while-revalidate` is the other useful tool. It serves the old copy at once and refreshes it in the background.

## A dangerous mistake

If a personal page is cached publicly, the next visitor sees someone else's account. Send `Cache-Control: private, no-store` on anything that depends on who is signed in, and test it.

## How a request finds the nearest edge

Two methods are common. With **DNS steering**, the CDN's name server replies with the address of a location near you. With **anycast**, every location announces the *same* address, and internet routing takes you to a close one. Anycast switches faster when a location fails, and spreads attacks over the whole network.

## Pull and push

- **Pull**: the edge fetches a file from your server the first time someone asks. Nothing to manage, and the first visitor in each region waits.
- **Push**: you upload files ahead of time. Good for a big launch or very large files.

Pull is the default. A **tiered cache**, also called an origin shield, adds a middle layer: 300 edges ask a few regional caches, and only those ask you. Without it, one new file can mean 300 requests to your server.

## Cache headers in full

| Header | Meaning |
| --- | --- |
| `public` | Anyone may store this, CDNs included |
| `private` | Only the user's own browser |
| `max-age=60` | Fresh for 60 seconds |
| `s-maxage=600` | A different time for shared caches |
| `no-cache` | Store it, but check before each use |
| `no-store` | Never keep a copy |
| `stale-while-revalidate=30` | Serve the old copy while fetching a new one |
| `stale-if-error=86400` | Serve the old copy if your server is failing |

`no-cache` is badly named. It *does* store a copy. When you mean "never", say `no-store`.

`stale-if-error` is a gift: your site can be down while most visitors see it working.

## The cache key

The edge decides whether two requests are the same by comparing a **cache key**, usually host, path and query string.

- **Too much in the key** ruins the hit ratio. If `?utm_source=…` is included, each campaign link is a separate copy. Remove such parameters.
- **Too little** shows the wrong content. If you serve different languages from one address, the language must be in the key. `Vary: Accept-Language` says so.

Getting this wrong is also a security hole. In **cache poisoning**, an attacker finds a header that changes your page but isn't part of the key, and gets a harmful version stored for everybody.

## More than files

Modern edges run code. Good uses are small and close to the user: redirects, checking a sign-in token, choosing an A/B test group, resizing images. Poor uses are anything that needs your main database, since you've moved the code nearer and the data is still far away.

CDNs also carry *uncached* traffic usefully. The user's connection ends nearby, and the rest of the trip uses connections that are already open and warm. They also absorb [attacks](/learn/abuse).

## Private files

For paid video or invoices, use **signed URLs**. Your server creates an address holding an expiry time and a signature. The edge checks the signature itself, so files stay cached and your server isn't asked each time.

## What to watch

- **Hit ratio by bytes and by requests.** They differ a lot. A few large files can dominate the bill.
- **Origin traffic.** This is what you're trying to reduce.
- **Purge time.** Know it before you need it.

```quiz
Q: You deploy new CSS and some users see a broken page. Filenames didn't change. Why?
- The CDN is down
* They have new HTML with old cached CSS
- CSS can't be cached
> With a hash in each filename, new HTML always points to matching CSS.
Q: Your hit ratio is 20% although every visitor sees the same page. What's a likely cause?
- The CDN is too small
* Tracking parameters in the address are part of the cache key
- The page is too large
> Each distinct address is stored separately. Strip parameters that don't change the content.
```
