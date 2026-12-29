---
title: Consistent hashing
summary: Add a server and move a slice of the data, not most of it.
---
The obvious way to spread keys over N servers is `hash(key) % N`. It works well until N changes. Go from 4 servers to 5 and about 80% of keys belong somewhere new. If those are caches, you've just emptied most of them.

## The ring

Picture the hash values as a circle. Put each server at a point on it. A key belongs to the first server you meet going clockwise.

When a server joins, it takes over only the stretch just before it. Everything else stays where it was. On average, only 1/N of the keys move.

```lab consistent-hashing
```

## Virtual nodes

With one point per server, some stretches are far longer than others by luck. Give each server a hundred points and the luck averages out. It has two more benefits:

- When a server dies, its load is spread over all the others instead of landing on one neighbour.
- A machine twice as big can have twice as many points.

## In use

Cassandra and DynamoDB place data this way, and many cache clients use it to choose a node. Redis Cluster does something simpler: 16,384 fixed slots, assigned to servers by a table. Moving a slot is an explicit step, which operators often prefer.

For copies, keep walking clockwise and use the next two *different* machines.

```quiz
Q: A ring of 10 cache servers loses one. Roughly what share of requests now miss?
- 90%
* 10%
- 0%
> Only the keys the lost server held are affected. The other nine still have everything they had.
```
