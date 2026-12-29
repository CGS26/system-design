---
title: Proxies, gateways and meshes
summary: The programs that stand in the middle, which one does what, and how to stop them multiplying.
---
A proxy receives a request and passes it on for somebody else. Once you see that load balancers, CDNs, gateways and meshes are all proxies, the subject gets much simpler.

## Forward and reverse

- A **forward proxy** acts for the *client*. A company's web filter is one, and so is a VPN exit. The website sees the proxy, not the person.
- A **reverse proxy** acts for the *server*. nginx in front of your app is one. The client sees the proxy, not your servers.

System design is mostly about the second.

## What a reverse proxy gives you

- One public address, with your servers hidden
- TLS in one place
- Compression and caching
- Protection from slow clients: it collects the whole request first, so your app isn't held up
- Routing by host or path
- Rejecting bad requests early

## The API gateway

With many services behind one front door, a gateway handles what they all need:

| Job | Why here |
| --- | --- |
| Check who's calling | Once, instead of in 30 services |
| [Rate limits](/learn/rate-limiting) | Before any work is done |
| Routing and versions | Clients don't need your internal map |
| Translation | REST outside, gRPC inside |
| Logs and request IDs | One place to start a trace |

```sim rate-limited
The gateway refuses what the servers couldn't handle anyway.
```

**Keep business rules out of it.** "Premium customers get free delivery" belongs in a service. Gateways that collect logic turn into a monolith nobody owns and everyone waits for.

Also, the gateway can check *who* is calling, but each service must still check *whether they may*. Only the orders service knows whose order it is.

## Backend for frontend

A phone needs small, combined responses. A web dashboard needs detail. One API for both suits neither. A **BFF** is a thin server for each kind of client, owned by that client's team, which collects and shapes data for it.

The danger is copying the same logic into three of them. Shared rules belong further back.

## Sidecars and the service mesh

Every service needs timeouts, retries, encryption and metrics when calling others. You can put these in a library, but then you need one in every language and must update them all.

A **sidecar** is a small proxy running beside each copy of a service. All traffic goes through it, so the features come without changing code. A **service mesh**, such as Istio or Linkerd, is all those sidecars plus a control centre that configures them.

| You get | You pay |
| --- | --- |
| Encryption and identity between services | About a millisecond a hop |
| Same retries and timeouts everywhere | Memory for each copy |
| Traffic splitting for canaries | A complex system to run and understand |
| Uniform metrics | Harder debugging: is it the app or the mesh? |

Newer designs share one proxy for each machine to cut the cost. With ten services you don't need a mesh. With two hundred in five languages, you probably do.

**Data plane** means the proxies that move traffic. **Control plane** means what tells them how. If the control plane dies, the data plane should carry on with what it last knew. This split appears everywhere in infrastructure.

## Things that go wrong in the middle

- **Stacked timeouts.** Give the outer layer a *longer* limit than the inner one. If the gateway gives up at 10 seconds and the service works for 30, you do 20 seconds of work for nobody.
- **Stacked retries.** Three layers with three tries each make 27. Choose one layer.
- **Lost addresses.** Every hop hides the caller's address. Use `X-Forwarded-For`, and trust it only from your own proxies.
- **Size limits.** An upload fails with 413 because one proxy in the chain allows only 1 MB.
- **Buffering.** A proxy that waits for the whole response breaks server-sent events.
- **Disagreement.** If two proxies read an odd request differently, an attacker can hide one request inside another. This is **request smuggling**. Keep them updated and strict.

## How many do you need?

A normal path is CDN, load balancer, app. Each extra hop needs a reason you can say aloud. If two boxes do nearly the same job, merge them.

```quiz
Q: The gateway times out after 5 seconds and the service behind it after 30. What happens to slow requests?
- They succeed after 30 seconds
* The caller gets an error while the service keeps working for nobody
- The gateway waits
> Outer limits should be longer than inner ones, or pass the deadline along so that everyone stops together.
```
