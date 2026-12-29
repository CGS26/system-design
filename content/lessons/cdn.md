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

```quiz
Q: You deploy new CSS and some users see a broken page. Filenames didn't change. Why?
- The CDN is down
* They have new HTML with old cached CSS
- CSS can't be cached
> With a hash in each filename, new HTML always points to matching CSS.
```
