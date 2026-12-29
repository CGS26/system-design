---
title: Inside a server
summary: CPU, memory, disk, threads and event loops. What actually runs out when a machine is "full".
---
Diagrams draw a server as a box. When it slows down, you need to know what's inside.

## Four things that run out

| Resource | Sign that it's full | Typical cause |
| --- | --- | --- |
| **CPU** | Work waits for a core | Parsing, encryption, compression, images |
| **Memory** | Slow pauses, or the process is killed | Caches without a limit, leaks, big responses |
| **Disk** | Operations wait in line | Databases, heavy logging |
| **Network** | Bandwidth or connections used up | Large files, too many open sockets |

There are quieter limits too: open files, database connections, and threads. A server with idle CPU that answers slowly is nearly always waiting for one of these.

## Processes, threads and tasks

- A **process** has its own memory. If one crashes, others carry on.
- **Threads** share a process's memory. Cheaper, and they can corrupt each other's data.
- **Tasks** (goroutines, virtual threads, async functions) are managed by the language, not the operating system. You can have hundreds of thousands.

**Concurrency** is dealing with many things at once. **Parallelism** is doing many at the same instant. One cook minding four pans is concurrent. Four cooks are parallel.

## Waiting is most of the job

A typical web request uses 5 ms of CPU and spends 45 ms waiting for a database. There are two ways to handle that.

**One thread per request.** Simple code. While it waits, the thread does nothing, but still takes memory, often around 1 MB. With 200 threads and 50 ms per request, you top out at 4,000 a second. If the database slows to 500 ms, the limit drops to 400.

**An event loop.** One thread starts each operation and moves on to the next while it waits. It handles thousands of connections cheaply. Node.js, nginx and Redis work this way. The rule is *never block the loop*. One slow calculation freezes everyone.

| | Threads | Event loop |
| --- | --- | --- |
| Good at | CPU work, simple code | Many waiting connections |
| Risk | Running out of threads | One slow task stops all |

Lightweight tasks give you the simple code of the first and the economy of the second, which is why most modern languages have them.

## Sharing memory safely

Two threads run `count = count + 1`. Both read 5, both write 6. One is lost. This is a **race condition**, and it's the same lost update you'll see in [databases](/learn/transactions).

- **Lock (mutex)**: one at a time. Hold it briefly.
- **Atomic operations**: the CPU does small changes in one step.
- **Don't share**: give each thread its own data and pass messages.

**Deadlock** happens when two threads each hold what the other needs. Take locks in a fixed order. **Contention** is when many threads want one lock, so adding cores makes it no faster.

## Pools

Opening a database connection takes several round trips, so keep some open and share them. How many? Fewer than people expect. A database with 8 cores can't truly do 500 things at once. It switches between them and gets slower. A starting point is about twice the number of cores in total, then measure.

If all are in use, requests wait. Give that wait a time limit too.

## Memory in layers

```text
CPU cache     1 ns       a few MB
Main memory   100 ns     many GB
SSD           100 µs     TB
Network       500 µs +   everything else
```

The operating system keeps recently read files in spare memory, known as the **page cache**. That's why "free memory" near zero is normal, and why a database is slow just after a restart.

**Garbage collection** cleans up unused memory in languages such as Java, Go and JavaScript. It can pause your program for a moment. Those pauses often explain an odd p99.

## Disks

An SSD does random reads well and **sequential** reads very well. Writes are safe only once they've been forced out of memory with `fsync`, which takes from a tenth of a millisecond to several. That one fact explains why databases use [logs](/learn/storage-engines).

## How to look

1. Is the CPU busy? Profile it.
2. If not, what is it waiting for? Look at pools, locks and slow calls.
3. Is memory growing steadily? Look for a leak.
4. Is the disk queue long? Look for logging or missing indexes.

> **Remember:** a server doesn't get "full" in general. One particular thing runs out. Find which.

```quiz
Q: CPU is at 15% but requests take 8 seconds. What do you check first?
- Buy a bigger machine
* Whether threads or connections are all waiting on something
- The network card
> The machine is idle because the work is stuck waiting. More CPU would be just as idle.
Q: In a Node.js server, one request sorts ten million items for 3 seconds. What do other users notice?
- Nothing, it's asynchronous
* Everyone waits for 3 seconds
- Only that user waits
> Pure calculation blocks the single event loop. Move it to a worker thread or a queue.
```
