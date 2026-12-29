---
title: Concurrency inside one machine
summary: Thread pools, semaphores, epoll, lock-free code and why adding cores can make a program slower.
---
[Inside a server](/learn/inside-a-server) introduced threads and event loops. This lesson goes a level deeper, to the tools that databases, proxies and queues are built from.

## The cost of switching

When a core stops one thread and starts another, that's a **context switch**. The switch itself takes a microsecond or two. The hidden cost is that the new thread's data isn't in the CPU cache yet, so it runs slowly at first.

A **system call** asks the operating system's kernel to do something, such as read a file. It's cheaper than a context switch, but still far dearer than a normal function call. Fast servers make fewer of them by doing work in batches.

## Thread pools

Creating a thread for each job is slow and has no limit. A **thread pool** keeps a fixed number of threads that take jobs from a queue.

| Work | Pool size to start from |
| --- | --- |
| Pure calculation | One thread for each core |
| Mostly waiting | Cores × (1 + waiting time ÷ working time) |

A job that works for 5 ms and waits for 45 ms suggests 10 threads for each core. Measure from there.

Two rules prevent most disasters. Give the queue a maximum length, or an overload will fill memory. And never let a job wait for another job in the *same* pool, because once every thread is waiting there's nobody left to do the work.

## Locks and their relatives

| Tool | What it allows | Use it for |
| --- | --- | --- |
| **Mutex** | One holder | Protecting shared data |
| **Read-write lock** | Many readers or one writer | Data that rarely changes |
| **Semaphore** | Up to N holders | Limiting calls to a slow service |
| **Condition variable** | Sleep until something is true | "Wake me when the queue isn't empty" |

A semaphore of 20 around a payment provider means a slow provider can hold at most 20 threads. That is the [bulkhead](/learn/resilience) idea in one line of code.

## Compare-and-swap

A CPU can do this in one step that can't be interrupted: "if this value is still 5, make it 6, and tell me whether it worked". It's called **compare-and-swap**, or CAS.

```js
// Add one without a lock. Try again if somebody got there first.
let old;
do { old = Atomics.load(counter, 0); }
while (Atomics.compareExchange(counter, 0, old, old + 1) !== old);
```

You've met the same idea before. An API's `If-Match` header and a database's version column are compare-and-swap over a network.

**Lock-free** structures are built from CAS. No thread can block the others by pausing at a bad moment. They're hard to write correctly, so use a well-tested library.

## Sharing hurts even without locks

CPUs move memory in blocks of 64 bytes, called cache lines. If two cores change two *different* counters that sit in the same block, the block bounces between them. This is **false sharing**, and it can make a program several times slower with nothing visibly wrong. The fix is to space the counters apart, or give each core its own and add them up when somebody asks.

Large servers have a similar effect at a bigger scale. In a **NUMA** machine, each processor has its own memory, and reaching the other's takes longer. Databases often pin work to one side.

## Waiting for ten thousand connections

Asking each connection "anything new?" is hopeless with 10,000 of them. The kernel can keep the list and report only those that are ready.

- **epoll** on Linux, and **kqueue** on macOS, report which connections are ready. Your code then reads from them. Nginx, Redis and Node.js rely on this.
- **io_uring** is newer. You put requests in one shared **ring buffer** and collect results from another, so many operations need few system calls.

A ring buffer is a fixed array whose end joins its beginning. One side writes, the other reads, and nothing is ever allocated. You'll find them in network cards, logging libraries and trading systems.

## Avoiding copies

Sending a file the simple way copies it from the kernel to your program and back again. **Zero-copy** calls such as `sendfile` skip your program entirely. Kafka uses this to feed consumers quickly.

**Memory mapping** (`mmap`) makes a file look like ordinary memory. The system loads parts as you touch them. It's convenient, but each first touch may stall on the disk without warning, which is why many databases manage their own memory.

**Copy-on-write** shares one copy until somebody changes it. Redis saves a snapshot by cloning its process this way. The clone costs little until writes arrive, and then memory use climbs.

## Not losing track of tasks

Starting a task is easy. Knowing when it ended, or that it failed, is where bugs hide. A forgotten task keeps a connection open, and its error goes nowhere.

*Structured concurrency* is one rule: a task can't outlive the block that started it. If you load a profile and its orders together, both finish before you go on. If one fails, the other is cancelled and you see the error. Kotlin, Swift, Python's `TaskGroup` and recent Java support it directly.

Pass a deadline down as well. When the user has 800 ms left, every task below should know it, and stop when it's gone.

One more trap is *priority inversion*. An urgent task waits for a lock held by an unimportant one, which itself never gets to run. Hold locks briefly, and don't share them between urgent and background work.

## Three ways to structure it

- **Shared memory with locks.** Fast, and easy to get wrong.
- **Channels.** Tasks pass messages to each other. This is Go's usual style.
- **Actors.** Each actor owns its data and handles one message at a time, so its data needs no locks. Erlang and Akka work this way, and actors can be spread over many machines.

A game server with one actor for each match, or a chat system with one for each room, gets correct ordering almost for free.

> **Remember:** the fastest shared data is data you don't share. Split the work so each core owns its part, then combine the results.

```quiz
Q: A pool has 10 threads. Each job starts a second job in the same pool and waits for it. What can happen?
* Every thread waits for a job that has no thread to run on
- The pool grows by itself
- Jobs run twice
> With 10 outer jobs running, no thread is free for the inner ones. Use a separate pool, or don't wait.
Q: Two threads update two separate counters and run slower together than one after the other. Why?
- Counters always need a lock
* The counters share a cache line, which bounces between cores
- The computer has too much memory
> That's false sharing. Move the counters apart, or give each core its own.
```
