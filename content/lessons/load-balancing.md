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

```quiz
Q: One of ten servers starts returning errors instantly. With "fewest open requests", what might happen?
- It gets less traffic
* It gets more traffic, because failing fast keeps its count low
- Nothing changes
> A server that fails in 1 ms always looks idle. Health checks must watch error rates, not only whether the server answers.
```
