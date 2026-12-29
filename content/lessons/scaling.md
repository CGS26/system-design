---
title: Scaling up and scaling out
summary: Bigger machines, more machines, and why "stateless" is the word that decides which you can do.
---
**Scaling up** means a bigger machine. **Scaling out** means more machines.

| | Up | Out |
| --- | --- | --- |
| Effort | Change a setting, restart | Needs a load balancer and careful state |
| Limit | The biggest machine sold | Very high |
| If one fails | Everything stops | The rest carry on |
| Best for | Databases, at first | App servers |

Scaling up is underrated. A single modern server can have hundreds of cores and terabytes of memory. For a database, buying a year of simplicity is often the smart move.

## Stateless servers

You can only add servers freely if any of them can handle any request. That means nothing important lives on one machine.

- Sessions go in a shared store or a signed token.
- Uploaded files go in an object store.
- Scheduled jobs run once somewhere, not once per server.

```sim load-balanced
Take one server down. Nobody notices, because no server is special.
```

## Autoscaling

Autoscaling adds servers when they get busy and removes them when it's quiet. It saves money and handles daily rhythms well. It isn't instant: noticing takes a minute, starting takes another. A sudden spike will hurt before help arrives, so keep some headroom.

Scale up quickly and down slowly. Otherwise the system flaps, removing servers just before it needs them again.

> **Remember:** more app servers push the problem to whatever they share. That's usually the database.

```quiz
Q: Users are randomly signed out after you add a second server. Why?
- The load balancer is broken
* Sessions are stored in each server's memory
- Two servers can't share a domain
> The second server has never seen the session. Move sessions to a shared store or use signed tokens.
```
