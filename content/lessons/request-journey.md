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

## DNS, step by step

The browser first checks its own memory, then the operating system's. If neither knows, it asks a **resolver**, usually run by the internet provider or a public one. If the resolver doesn't know either, it asks three kinds of server in turn:

1. A **root** server: "who handles `.example`?"
2. The **top-level domain** server: "who handles `shop.example`?"
3. The **authoritative** server: "what's the address of `shop.example`?"

Every answer is cached, so most lookups never go that far. There's a full lesson on [DNS](/learn/dns).

## The TLS handshake

TLS does two jobs. It **encrypts**, so nobody on the way can read or change the traffic. It also **proves identity**: the server shows a certificate, signed by an authority your browser trusts, saying it really is `shop.example`.

With TLS 1.3, the client sends its half of a key exchange in the first message. The server replies with its half and its certificate. Both now compute the same secret without ever having sent it. One round trip, and everything after is encrypted with fast symmetric keys.

A returning visitor can send its request along with the first message. This **0-RTT** mode saves a trip, but an attacker could replay the message, so use it only for requests that change nothing.

## What an HTTP exchange looks like

```http
GET /products/81 HTTP/1.1
Host: shop.example
Accept: text/html
Accept-Encoding: br, gzip
Cookie: session=9f2c…

HTTP/1.1 200 OK
Content-Type: text/html; charset=utf-8
Content-Encoding: br
Cache-Control: private, max-age=0
ETag: "a81f"
```

The `ETag` names this version of the page. Next time the browser asks "has it changed since `a81f`?", and the server can answer `304 Not Modified` with no body.

## Inside your data centre

1. The **load balancer** ends the encrypted connection and picks a server.
2. The **app server** reads the session, checks permission and runs your code.
3. It asks the **cache**. On a miss it asks the **database**.
4. It builds the response, compresses it and sends it back.

A page that makes 20 queries one after another at 2 ms each spends 40 ms waiting. The same work in one query, or in parallel, might take 5 ms. Counting round trips matters here just as it does across oceans.

## What the browser does with it

1. Parse the HTML into a tree.
2. Fetch the CSS, which **blocks drawing** until it arrives.
3. Run scripts. An ordinary `<script>` stops parsing. `defer` waits until parsing is finished.
4. Work out the layout, then paint.

People judge speed by what they see, so three measures are widely used: **LCP** (when the main content appears, aim for under 2.5 seconds), **INP** (how quickly the page reacts, under 200 ms) and **CLS** (how much it jumps about, under 0.1).

## A time budget

For a visitor 40 ms from your server, on a first visit:

| Step | Time |
| --- | --- |
| DNS | 20 ms |
| TCP, one round trip | 40 ms |
| TLS, one round trip | 40 ms |
| Request and response | 40 ms |
| Server work | 60 ms |
| **First byte** | **200 ms** |

Only 60 of the 200 ms are your code. Before optimising anything, find out which row you're in.

```quiz
Q: Users far away say your site is slow. Server logs show 20 ms per request. What helps most?
- A faster app server
* Ending connections closer to them, with a CDN
- A bigger database
> The server is already quick. The time goes on round trips, so shorten the distance they travel.
Q: A page makes 30 database queries one after another, each taking 3 ms. What's the best first fix?
- A faster CPU for the app server
* Combine them, or run them in parallel
- Add a CDN
> The time is 30 round trips in a row. Fewer trips beats faster trips.
```
