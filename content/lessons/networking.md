---
title: How networks behave
summary: IP, TCP, UDP and three versions of HTTP, explained by the problems each one solves.
---
Everything in this course travels over a network that loses, delays and reorders things. Knowing what the lower layers do for you explains a lot of odd behaviour higher up.

## Layers

| Layer | Job | Examples |
| --- | --- | --- |
| Application (7) | What the message means | HTTP, DNS, gRPC |
| Transport (4) | From program to program | TCP, UDP, QUIC |
| Network (3) | From machine to machine | IP |
| Link and physical (1 and 2) | Across one cable or radio | Ethernet, Wi-Fi |

"Layer 4" and "layer 7" load balancers get their names from here. TLS sits between transport and application.

## Addresses

An **IPv4** address has 32 bits, about 4 billion in all, and they've run out. So homes and offices share one through **NAT**. **IPv6** has 128 bits.

Ranges are written as `10.0.0.0/16`, meaning that the first 16 bits are fixed and the other 16 are free, which gives 65,536 addresses. Ranges starting with 10, 172.16 to 172.31, and 192.168 are private.

A **port** picks the program on a machine: 443 for HTTPS, 5432 for PostgreSQL. A connection is identified by four things: source address and port, destination address and port. One client address can therefore open at most about 64,000 connections to a single destination, which proxies do run into.

## TCP: reliable and in order

IP may drop, repeat or reorder packets. **TCP** hides that:

1. **Handshake.** SYN, SYN-ACK, ACK. One round trip before any data.
2. **Numbering.** Every byte is numbered. The receiver confirms what it has, and missing parts are sent again.
3. **Flow control.** The receiver says how much room it has.
4. **Congestion control.** The sender starts slowly and speeds up until packets are lost.

The fourth has a practical effect. A new connection can send only about 14 KB in its first round trip, then roughly doubles each time. So a 14 KB page over a long distance arrives in one trip, and a 100 KB page takes three or four. This **slow start** is another reason to keep connections open.

## UDP: just send it

**UDP** sends a packet and forgets it. No connection, no order, no repeats. That's right when a late answer is useless: a voice call, a game position, a DNS question.

| | TCP | UDP |
| --- | --- | --- |
| Delivery | Guaranteed, or you're told | Maybe |
| Order | Kept | Not kept |
| Setup | One round trip | None |
| Use | Web, databases, files | Calls, games, DNS, QUIC |

## HTTP/1.1, 2 and 3

**HTTP/1.1** handles one request at a time on a connection. Browsers open six to each site to compensate.

**HTTP/2** sends many requests at once over one connection and compresses headers. But it sits on TCP, which insists on order. If one packet is lost, *every* request waits for it. This is **head-of-line blocking**.

**HTTP/3** replaces TCP with **QUIC**, built on UDP. Each request is its own stream, so a lost packet delays only its own. Encryption is built in, so setup takes one round trip instead of two. And connections survive when a phone moves from Wi-Fi to mobile. On a good wired link you'll hardly notice. On a poor mobile one you will.

```lab handshakes
```

## Keeping connections

Setting up a connection costs two or three round trips. Reuse them:

- **Keep-alive** between browser and server
- **Pools** between your services and to the database

One trap is that the server or a firewall closes an idle connection just as you send on it, and you get a "connection reset". Make the client's idle limit *shorter* than the server's.

## What programmers wrongly believe

A famous list of false assumptions, from engineers at Sun Microsystems:

1. The network is reliable.
2. Latency is zero.
3. Bandwidth is infinite.
4. The network is secure.
5. The layout doesn't change.
6. There is one administrator.
7. Transport costs nothing.
8. The network is all the same.

Each has caused real outages. When you draw an arrow between two boxes, read this list.

## When a call fails, what do you know?

| What you see | What it means |
| --- | --- |
| Connection refused | The machine is up, the program isn't. **Not done** |
| Connection timed out | Can't reach it. **Not done** |
| Reset, or reply timed out | You sent it. **It may have been done** |

The third case is why [idempotency](/learn/idempotency) matters so much.

## A private network in the cloud

Your servers live in a **VPC**, a private range of addresses divided into **subnets**. Put load balancers in public subnets, and servers and databases in private ones with no route from the internet. **Security groups** say who may talk to whom. Traffic between zones usually costs money, and traffic out to the internet costs more.

```quiz
Q: Why can HTTP/2 be slower than expected on a poor mobile connection?
- It doesn't compress headers
* One lost packet holds up every request on the connection
- It opens too many connections
> TCP must deliver bytes in order. HTTP/3 gives each request its own stream over QUIC.
Q: You sent a request and the reply timed out. What do you know?
- The server didn't do it
- The server did it
* Nothing certain. It may or may not have happened
> The request, the work or the reply could have been lost. Retry only if repeating is safe.
```
