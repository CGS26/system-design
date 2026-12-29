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

## How each one works

**Long polling.** The client asks. The server holds the request until there's news or 30 seconds pass, then answers. The client asks again at once. It works through every proxy, and wastes a request for each message.

**Server-sent events.** An ordinary HTTP response that stays open:

```http
Content-Type: text/event-stream

id: 412
data: {"price": 104.2}

id: 413
data: {"price": 104.3}
```

If the connection drops, the browser reconnects by itself and sends `Last-Event-ID: 413`, so you can carry on from there.

**WebSocket.** Begins as an HTTP request with `Upgrade: websocket`, then becomes a two-way pipe for small messages. You get speed and freedom, and must build reconnecting, resuming and heartbeats yourself.

**WebRTC** connects two browsers *directly*, mostly over UDP. It's for voice, video and fast games, where a late packet is worthless. You still need a server to introduce the two sides, and a relay for networks that block direct connections.

**Push notifications** go through Apple or Google and reach a phone when your app isn't running. They may be late or lost, so treat them as a hint to open the app.

## Reaching the right connection

Ana is connected to server 3. A message for her arrives at server 7. There are two designs:

1. **Directory.** A shared cache records `ana → server 3`. Server 7 looks it up and forwards. Efficient for one-to-one messages.
2. **Publish and subscribe.** Each server subscribes to channels for the users it holds. Server 7 publishes to Ana's channel and the broker delivers. Simpler, and better for rooms.

For a room with 100,000 viewers, don't have one server send 100,000 copies. Send one copy to each connection server, and let each pass it to its own viewers.

```sim live-chat
Compare the messages going into the fan-out with those coming out.
```

## Heartbeats

A phone that enters a tunnel doesn't say goodbye. The server believes the connection is alive for minutes. So each side sends a small ping every 20 to 30 seconds, and closes after two or three go unanswered. This also stops proxies from cutting "idle" connections.

## Slow readers

If a client reads more slowly than you send, messages pile up in the server's memory. One bad connection can grow to gigabytes. Give each connection a limited buffer, then choose:

- **Drop old messages**, for prices or positions where only the latest matters.
- **Disconnect**, for chat, and let it catch up from storage.

## When everyone reconnects

A server restarts and 50,000 clients reconnect in the same second, each signing in and loading its history. That can take down the next server, and so on. Have clients wait a random time, and longer after each failure. Restart servers slowly, one after another.

## Capacity

A connection that does nothing costs mostly memory, about 10 to 50 KB with its buffers. So 50,000 need a few gigabytes. Messages cost CPU. Work out both: a million quiet connections and ten thousand chatty ones are very different problems.

```quiz
Q: A dashboard shows prices that change every second. Users only watch. What fits best?
* Server-sent events
- WebSockets
- Polling every 100 ms
> Data only flows one way. Server-sent events use plain HTTP and reconnect by themselves.
Q: Why send a small ping every 30 seconds on a WebSocket?
- To keep the CPU awake
* To find dead connections and stop proxies closing idle ones
- To measure bandwidth
> A lost connection gives no signal by itself. Without heartbeats you'd hold it, and count that user as online.
```
