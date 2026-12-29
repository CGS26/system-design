---
title: The journey of a request
summary: What happens between pressing Enter and seeing a page, and where the time goes.
---
Knowing this path tells you where time goes and where a system can break. Say someone opens `https://shop.example`.

1. **DNS.** The browser asks for the address behind the name. The answer is cached for as long as its *time to live* allows.
2. **TCP.** Browser and server exchange messages to open a connection. One round trip.
3. **TLS.** They agree on encryption keys. One more round trip with TLS 1.3.
4. **HTTP.** The browser sends the request and the first byte comes back. Another round trip, plus the server's own work.
5. **Load balancer, app server, database.** Inside the data centre each hop costs well under a millisecond. Queries cost more.
6. **Rendering.** The browser fetches styles, scripts and images, then draws.

## Distance is the expensive part

Light in fibre covers about 200 km each millisecond. London to Sydney and back can't beat roughly 170 ms, however fast your code is. Three round trips before the first byte is half a second spent on geography.

| Trick | What it saves |
| --- | --- |
| Keep connections open | Skips steps 2 and 3 on later requests |
| HTTP/2 | Many requests share one connection |
| HTTP/3 | Merges steps 2 and 3 and copes better with lost packets |
| CDN | Ends the connection close to the user |

## Where DNS fits in a design

DNS can return different addresses to different users, which makes it a coarse load balancer between regions. It is slow to change, though. Even with a 60-second time to live, some resolvers hold on longer, so don't rely on DNS alone for quick failover.

```quiz
Q: Users far away say your site is slow. Server logs show 20 ms per request. What helps most?
- A faster app server
* Ending connections closer to them, with a CDN
- A bigger database
> The server is already quick. The time goes on round trips, so shorten the distance they travel.
```
