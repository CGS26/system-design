---
title: Mobile and offline-first
summary: Old versions you can't update, networks that vanish, and apps that work without a connection.
---
A web server is one version, always on, on a good network. A phone is the opposite of all three.

## You can't take it back

When you release a website, everybody has it within minutes. When you release an app, the store may review it first, and some people never update. You'll be serving last year's version for a long time.

- **Send the app version** with every request, so that you know what's out there.
- **Only add to your API.** Never remove or rename a field that an old version reads.
- **Release in steps**, such as 1%, 10%, then everyone, and stop if crashes rise.
- **Put risky features behind flags** the server controls. It's your only quick "undo".
- **Plan a forced update** from the first version: a screen that says "please update". If it isn't in version 1, it can't help you with version 1.

## Networks that come and go

Phones move from Wi-Fi to mobile data in the middle of a request, enter tunnels, and claim to be connected when nothing gets through.

- Every write needs an [idempotency key](/learn/idempotency), created on the phone. "Did my order go through?" is a normal question here.
- Use timeouts and retries with random delays.
- Ask for little. One request shaped for the screen beats six general ones.
- HTTP/3 survives a change of network without starting again.

Test with the network switched off, and with it switched off *halfway through*.

## Battery

The radio is one of the most expensive things on a phone. After each use it stays awake for several seconds. Asking the server every ten seconds therefore keeps it on all the time.

Combine requests, let the operating system schedule background work, and use push messages in place of polling. Location is the other big one: ask for the roughest accuracy that will do.

## Large uploads

A 500 MB video on a train will be interrupted. A **resumable upload** cuts it into parts.

1. Ask the server for an upload ID.
2. Send parts of a few megabytes, each with a checksum.
3. After a break, ask which parts arrived.
4. Send the rest, then say "done".

Object stores support this directly, so the file never needs to pass through your own servers.

## Long lists

Load a page at a time using a cursor, as described in [API design](/learn/api-design). This is **pagination**, and with a phone it matters more: people scroll back, lose signal, and return an hour later. Keep what you've loaded, and show it at once while you check for something newer.

## Four levels of offline

| Level | Behaviour | Effort |
| --- | --- | --- |
| 1 | An error screen | None |
| 2 | Shows what was loaded before | Small |
| 3 | Accepts changes, sends them later | Medium |
| 4 | **Local-first**: works fully, syncs when it can | Large |

Most apps should reach level 2, and level 3 for their main action. Level 4 suits notes, tasks, and people who work in basements and fields.

## How a sync engine works

The app reads and writes a small database on the phone, usually SQLite. The screen never waits for the network. A **sync engine** runs alongside.

**Sending.** Each change goes into a queue on the phone, the *outbox*, in the same local transaction as the change. The engine sends them in order and removes each when it's confirmed.

**Receiving.** The app says "give me everything after position 48,210" and gets the changes since then. The position comes from the server, not from the phone's clock, which may be wrong by a day.

**Deleting.** You can't just remove a row, because other devices need to hear about it. Leave a marker, called a **tombstone**, and clear old ones after a few months. A device that's been away for longer has to start fresh.

**Conflicts.** Two people changed one thing while apart. In order of effort:

1. The last change wins. Fine for a setting.
2. Merge field by field. One changed the title and the other the date, so keep both.
3. Use types that always merge, called CRDTs. Good for text.
4. Ask the person. Rarely, and only when it matters.

[Resolving conflicts](/learn/conflict-resolution) goes into these.

The server side of a sync service:

```sim file-sync
```

## Decide on the server

A phone belongs to its user, who can change anything on it. Check permissions, prices and limits on the server, every time. If an offline change turns out not to be allowed, the app must undo it and explain. Design that screen early.

## Changing the local database

Every phone has its own copy, at whatever version it was last opened. A person may jump from version 3 to version 11. Keep every migration, run them in order, and test the long jumps. If one fails, the user has lost their data, and you can't log in to fix it.

## Keeping data on the device safe

Keep tokens in the system's secure storage, not in ordinary files. Encrypt anything sensitive. Clear local data at sign-out. Assume that anyone can read the keys inside your app, because they can.

> **Remember:** write locally, sync in the background, let the server decide. And ship the "please update" screen in version 1.

```quiz
Q: An app deletes a row locally and simply stops sending it. What happens on the user's tablet?
- It disappears too
* It stays, and may even be synced back to the phone
- The tablet shows an error
> Other devices need to be told. That's what a tombstone is for.
Q: Why not use the phone's clock to ask for "changes since 10:42"?
* The clock may be wrong, so changes are missed or repeated
- Phones have no clock
- It uses more data
> Use a position that the server hands out. It only ever goes forward.
```
