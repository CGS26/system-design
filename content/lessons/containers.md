---
title: Containers and Kubernetes
summary: What a container really is, what the orchestrator does all day, and the settings that cause outages.
---
"It works on my machine" was a real problem. Containers solved it by shipping the machine's contents along with the program.

## Virtual machines and containers

| | Virtual machine | Container |
| --- | --- | --- |
| Contains | A whole operating system | Your program and its files |
| Starts in | Tens of seconds or more | Under a second, plus the program's own start |
| Size | Gigabytes | Megabytes |
| Isolation | Strong | Weaker, shares the host's kernel |

A container is an ordinary Linux process with two restrictions. **Namespaces** limit what it can *see*. **Cgroups** limit what it can *use*. That's nearly all there is to it.

An **image** is a stack of read-only layers. Put what seldom changes (dependencies) before what changes often (your code), and builds become quick:

```dockerfile
FROM node:22-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:22-slim
WORKDIR /app
COPY --from=build /app .
USER node
CMD ["node", "dist/server.js"]
```

Use small bases, don't run as root, pin versions, and never put secrets in an image. They stay in the layers even if a later step deletes them.

## What an orchestrator does

With 300 containers on 40 machines, someone must decide where each goes, restart the dead, connect them and replace them gradually. **Kubernetes** does it by **reconciling**: you state what you *want*, and loops work constantly to make reality match.

"I want 5 copies of `orders`." A machine dies, leaving 3. The loop sees 3, wants 5, and starts 2. No one is woken up. This idea of declaring the end state is the most valuable part of it.

| Object | Meaning |
| --- | --- |
| **Pod** | One or more containers that live together |
| **Deployment** | Keep N copies, replace them gradually |
| **Service** | One steady name for changing pods |
| **Ingress or Gateway** | The way in from outside |
| **ConfigMap, Secret** | Settings and credentials |
| **StatefulSet** | Pods with fixed names and disks |
| **DaemonSet** | One on every machine |
| **Job, CronJob** | Run to completion, or on a schedule |

The **control plane** is an API server, [etcd](/learn/consensus) to store everything, a scheduler and controllers. If it goes down, running pods carry on. You just can't change anything.

## Requests and limits

- **Request**: what's reserved. The scheduler uses it to choose a machine.
- **Limit**: the most it may use.

Get these wrong and you'll have trouble:

- **Memory over its limit**: the container is killed (`OOMKilled`).
- **CPU over its limit**: it's slowed down, which appears as odd p99 spikes while average CPU looks low.
- **Requests too high**: you pay for idle machines.
- **No requests**: machines get overfilled, and pods are evicted.

Set memory limits always. Set CPU requests carefully, and be wary of CPU limits on anything where latency matters.

## Probes

| Probe | If it fails |
| --- | --- |
| **Startup** | Keep waiting, then restart |
| **Readiness** | Stop sending traffic |
| **Liveness** | Restart the container |

The classic mistake is a liveness probe that checks the database. The database slows down, every pod is restarted at once, and a small problem becomes an outage. **Liveness should test only the process itself.** Many services do better without one.

## Rolling out without errors

1. New pod starts and passes readiness.
2. Old pod is told to stop (`SIGTERM`), and removed from the service list *at the same time*.
3. For a few seconds, some callers still use it.

So on `SIGTERM`, keep serving for about 5 to 10 seconds, finish what's in progress, then exit. Add a **pod disruption budget**, so maintenance never takes too many at once, and spread copies over zones.

## Scaling

- **Horizontal**: more pods, by CPU or a measure of your own such as queue length.
- **Vertical**: bigger pods.
- **Cluster**: more machines, when pods don't fit. This takes a minute or two.

## Databases in Kubernetes?

Possible, with StatefulSets and an **operator** that knows how to run that database. Unless your team is experienced with both, use a managed database and keep the cluster for stateless things.

## Do you need it?

For a few services, a managed container platform or a simple virtual machine is enough. Kubernetes pays off when you have many services, several teams and people to run it. It isn't an achievement. It's a cost with benefits.

```quiz
Q: The database is slow for a minute and every pod restarts. Why?
- Kubernetes detected a bad release
* The liveness probe depends on the database
- Memory ran out
> Restarting can't fix a slow database. Check dependencies in readiness at most, never in liveness.
Q: Average CPU is 30% of the limit but p99 has spikes. What could it be?
* Brief bursts hitting the CPU limit and being slowed
- Too many replicas
- The image is too large
> Limits are enforced in slices of about 100 ms. A short burst can use its share and be paused for the rest.
```
