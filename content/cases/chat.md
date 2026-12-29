---
title: Chat
ask: Deliver messages between people in real time, in order, without losing any.
level: Intermediate
kind: Messaging
focus: Connections, ordering
---
## What it must do

- One-to-one and group messages, up to 500 people
- Delivered at once if someone is online, and later if not
- History on every device
- Sent, delivered and read marks

A message we've confirmed must never be lost. Messages in one chat must appear in the same order for everyone.

## The numbers

For 100 million daily users sending 40 messages each:

| Quantity | Working | Result |
| --- | --- | --- |
| Messages | 4B ÷ 86,400 × 2.5 | 116,000 a second at peak |
| Storage | 4B × 300 bytes | 1.2 TB a day |
| Open connections | 10% online at once | 10 million |

At around 100,000 connections per server, that's about 100 socket servers, plus spares.

## Interface and data

A WebSocket carries small frames both ways:

```json
{ "type": "send", "chat": "c_7", "client_id": "u81-5512", "body": "On my way" }
{ "type": "ack",  "client_id": "u81-5512", "seq": 412 }
```

`messages(chat_id, seq, sender, body, sent_at)`, with chat as the shard key and `seq` for order. Writes are heavy and always "the latest in this chat", which suits a wide-column store.

## The design

```sim chat
Take a log shard down. Half the chats stop, and the other half don't notice.
```

1. Ana's socket server receives the message.
2. It's saved, and gets the next `seq` for that chat.
3. Only now is Ana told "sent".
4. The message is published to the servers holding the other members' connections.
5. Anyone offline gets a push notification.

## Order

Don't sort by clock. Phones have the wrong time and servers disagree. Give each chat its own counter, handed out by the shard that owns the chat.

Each device remembers the last `seq` it has. If 414 arrives after 412, it knows to ask for 413. The same trick handles reconnecting: "give me everything after 412".

## Duplicates

If the acknowledgement is lost, the phone sends again. The `client_id` is unique for each message, so the server recognises the repeat and returns the original `seq`.

## Presence

"Online" is a key in memory that expires after 30 seconds and is renewed by a heartbeat. Only tell people who have that chat open. Broadcasting every change to every contact would cost more than the messages.

## What breaks

- **A socket server dies.** Its 100,000 users reconnect. Random delays stop them all arriving at once.
- **Big groups.** 500 members means 500 deliveries. Beyond that, let clients fetch rather than pushing to everyone.
- **End-to-end encryption.** The server can't read messages, so search has to happen on the device.

## What we traded

We save before confirming, which costs a few milliseconds on each message and means a tick can be trusted.
