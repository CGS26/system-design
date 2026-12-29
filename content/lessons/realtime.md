---
title: Real-time updates
summary: Four ways to tell a browser something changed, and what a million open connections cost.
---
HTTP is a conversation the client has to start. Live chat, scores and maps need the server to speak first.

| Method | How it works | Choose it when |
| --- | --- | --- |
| Polling | Ask every few seconds | Updates are rare and delay is fine |
| Long polling | Ask, and the server waits to answer | You need something that works everywhere |
| Server-sent events | One response that never ends | Only the server needs to push |
| WebSocket | A two-way connection | Both sides talk often: chat, games, shared editing |

Don't dismiss polling. Every 30 seconds for 10,000 users is 330 requests a second, which one server can handle.

## Open connections are state

App servers are easy to replace because they hold nothing. A server with 50,000 open sockets holds 50,000 relationships. That changes several things.

- **Routing.** To reach Ana, you must know which server she is connected to. Keep a shared map of user to server, or publish each message to all socket servers.
- **Deploys.** Restarting drops everyone. Drain servers slowly, and have clients reconnect after a random delay.
- **Missed messages.** Phones lose signal. Number the messages so a client can say "I have everything up to 412".

```sim chat
Take presence down, then a log shard. Which one do users notice?
```

> **Remember:** the live connection is a shortcut, not the record. Save the message first, then push it.

```quiz
Q: A dashboard shows prices that change every second. Users only watch. What fits best?
* Server-sent events
- WebSockets
- Polling every 100 ms
> Data only flows one way. Server-sent events use plain HTTP and reconnect by themselves.
```
