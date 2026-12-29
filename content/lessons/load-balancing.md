---
title: Load balancing
summary: How traffic is shared, how dead servers are noticed, and which algorithm to choose.
---
A load balancer gives clients one address and spreads their requests over many servers. It also stops sending traffic to servers that fail, which matters just as much.

## Layer 4 and layer 7

**Layer 4** forwards connections without reading them. It's fast and works for any protocol.

**Layer 7** understands HTTP. It can send `/images` to one group and `/api` to another, retry a failed request, and handle TLS. Most web systems want this.

## Choosing a server

| Algorithm | Good when |
| --- | --- |
| Round robin | Servers and requests are all alike |
| Weighted round robin | Some servers are bigger |
| Fewest open requests | Requests vary in length |
| Best of two random choices | Several balancers share the same servers |
| Hash of a key | The same user should reach the same server |

Real servers are never quite alike. One has a noisy neighbour or a failing disk. Here one of five runs at 40% speed.

```lab load-balancing
```

## Health checks

The balancer calls something like `/healthz` every few seconds and drops servers that fail several times running.

Be careful what the check tests. If it includes the database and the database hiccups, *every* server fails at once and the balancer has nowhere to send traffic. Check that the server itself can work, and report on dependencies separately.

> **Remember:** the balancer is a single point of failure too. Run at least two.

## The algorithms up close

**Round robin** gives each server the next request in turn. It ignores how long requests take, so one server can collect several slow ones by bad luck.

**Fewest open requests**, usually called **least connections**, watches what's actually in progress. A slow server naturally gets less. It's the best general default for one balancer.

**Best of two random choices** picks two servers at random and uses the less busy one. It sounds crude, but it avoids nearly all bad luck. It also avoids the **herd effect**, where several balancers all see the same "least busy" server and flood it together.

**Hash of a key** sends the same user or item to the same server, which keeps that server's local cache warm. Use [consistent hashing](/learn/consistent-hashing), so that adding a server doesn't move everyone.

## Where balancing happens

| Level | Example | Good at |
| --- | --- | --- |
| DNS | Different addresses for different places | Choosing a region |
| Anycast | One address announced from many places | Reaching the nearest edge |
| Layer 4 | Forwards packets or connections | Huge volume, any protocol |
| Layer 7 | Reads HTTP | Routing by path, retries, TLS |
| In the client | The caller picks from a list | Calls between services, no extra hop |

Large sites stack them: DNS or anycast picks a region, layer 4 spreads over many layer 7 balancers, and those pick a server.

Client-side balancing needs an up-to-date list of servers, which comes from [service discovery](/learn/membership).

## Two kinds of health check

- **Active**: the balancer calls a test address every few seconds.
- **Passive**: it watches real traffic and removes a server that returns many errors.

Use both. And set a floor: if more than half the servers look unhealthy, the check itself is probably wrong. Many balancers then ignore it and send traffic everywhere, which is called **panic mode**.

Keep three questions apart. *Is the process alive?* If not, restart it. *Is it ready for traffic?* If not, stop sending requests but leave it running. *Has it finished starting?* Until then, don't judge it.

## Taking a server out gently

**Connection draining** stops new requests and lets current ones finish, usually for up to 30 seconds. Without it, each deployment cuts off a few users mid-request.

**Slow start** does the opposite for a new server. It gets a small share of traffic at first, while its caches and connections warm up.

## Ending TLS

Decrypting at the balancer keeps certificates in one place and lets it read the request. Traffic to your servers then travels inside your network. Encrypt that part again unless you have a strong reason not to. "It's internal" has been the first line of many breach reports.

The server now sees the balancer's address instead of the user's. The balancer adds the original in `X-Forwarded-For`. Trust that header only when it comes from your own balancer, because anybody can send one.

## Making the balancer itself reliable

Two balancers share one **virtual IP address**. The active one answers for it. If it goes quiet, the other takes the address over within a few seconds. Cloud balancers do something similar for you, across zones.

## Long connections

WebSockets and gRPC keep a connection open for hours. A layer 4 balancer decides once, when the connection opens, so a new server stays idle while old ones stay busy. Use a layer 7 balancer that spreads individual requests, or have clients reconnect from time to time.

## Two more ideas at large scale

Picking two servers at random and using the less busy one is called the **power of two choices**. It nearly matches perfect knowledge at almost no cost.

With **direct server return**, the balancer handles only incoming packets, and servers answer the user directly. Replies are far larger than requests, so one balancer can then serve enormous traffic. It works only at layer 4.

When a server is told to stop, it should do a **graceful shutdown**: report itself as not ready, finish what it has, close its connections, then exit.

```quiz
Q: One of ten servers starts returning errors instantly. With "fewest open requests", what might happen?
- It gets less traffic
* It gets more traffic, because failing fast keeps its count low
- Nothing changes
> A server that fails in 1 ms always looks idle. Health checks must watch error rates, not only whether the server answers.
Q: You add five servers to a gRPC service behind a layer 4 balancer, and they stay idle. Why?
- They are unhealthy
* Existing long-lived connections stay on the old servers
- gRPC can't be balanced
> Layer 4 balances connections, not requests. Balance at layer 7 or make clients reconnect.
```
