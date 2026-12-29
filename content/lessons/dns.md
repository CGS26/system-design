---
title: DNS in depth
summary: The internet's address book, how it steers traffic, and why it's so often to blame.
---
DNS turns `shop.example` into an address a machine can use. It's one of the largest distributed databases there is, and it works because nearly every answer is cached.

## Who answers

1. Your device asks a **recursive resolver**, run by your provider or a public service such as 1.1.1.1.
2. If the answer isn't cached, the resolver asks a **root** server, then the **.example** servers, then your **authoritative** servers.
3. It caches the answer for the record's **time to live** (TTL).

Your job is the last part: the authoritative servers, normally run by a DNS provider, and the records in them.

## Records you'll use

| Type | Holds | Example |
| --- | --- | --- |
| A | IPv4 address | `203.0.113.10` |
| AAAA | IPv6 address | `2001:db8::10` |
| CNAME | "Same as this other name" | `shop.cdn.example` |
| MX | Where mail goes | `mail.example` |
| TXT | Free text, for proving ownership and mail rules | `v=spf1 …` |
| NS | Which servers are authoritative | `ns1.provider.example` |
| SRV | Host *and* port of a service | Used inside clusters |
| CAA | Who may issue your certificates | `letsencrypt.org` |

A CNAME can't be used on the bare domain (`shop.example` with nothing in front), because other records must live there. Many providers offer an `ALIAS` record as a way round it.

## Choosing a TTL

| TTL | Good | Bad |
| --- | --- | --- |
| A day | Fast, works through a provider outage | Changes take a day |
| 5 minutes | Reasonable for most | |
| 30 seconds | Quick failover | More lookups, and depends heavily on the provider |

Before a planned move, lower the TTL *at least one old TTL in advance*. If it's a day, lower it the day before. Afterwards, raise it again.

Caches don't always obey. Some resolvers use a minimum of their own, and some programs look a name up once and keep it until they restart. Old Java versions were known for that. Keep the old address working for a while after any change.

"This name doesn't exist" is cached too. If you test a name before creating it, you may have to wait.

## Steering traffic

| Policy | Answers with | Use |
| --- | --- | --- |
| Round robin | Several addresses in turn | Simple spreading |
| Weighted | 95% old, 5% new | Gradual moves |
| Latency or location | The nearest region | Several regions |
| Failover | The backup if a check fails | Disaster recovery |

There's a limit to how exact this can be. DNS sees the *resolver's* location, not the user's, though many resolvers pass on part of the user's address. It also can't see load, and one large office behind one resolver all goes to one place.

## Names inside your system

Services find each other by name too. Kubernetes gives each service a name such as `orders.shop.svc.cluster.local`. It's simple, but clients that cache the answer keep calling machines that have gone. [Service discovery](/learn/membership) covers alternatives.

## Security

- Ordinary DNS isn't encrypted. **DNS over HTTPS** hides questions from others on the network.
- **DNSSEC** signs answers so that they can't be forged. It adds steps where a mistake takes your domain offline.
- **Subdomain takeover**: you delete a cloud service but leave the CNAME pointing to it. Someone else claims that name and now runs a site on your domain. Delete the record first.
- **Your registrar account** is the key to everything. Use a second factor and lock the domain.

## When DNS fails

If your names can't be found, everything is down, though every server is healthy. In 2016 an attack on the provider Dyn made Twitter, GitHub, Netflix and many others unreachable for hours. In 2021, Facebook's network withdrew the routes to its own DNS servers, and the tools needed to fix it relied on that same DNS.

What to take from them:

- For critical domains, use two DNS providers.
- Keep a way in that doesn't depend on your own DNS.
- Watch the expiry of domains and certificates. Both have taken down very large companies.

> **Remember:** it's not always DNS. But it's quick to check, so check it early: `dig shop.example +trace`.

```quiz
Q: Your record's TTL is 24 hours and you must move servers on Friday. When do you lower it?
- On Friday, just before
* By Thursday, at least 24 hours ahead
- It makes no difference
> Resolvers that cached the record on Friday morning keep it for the TTL they saw then. The old value must expire first.
```
