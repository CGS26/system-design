---
title: Collaborative editor
ask: Let several people type in one document at the same time, with nobody losing a word.
level: Advanced
kind: Productivity
focus: Merging edits, CRDTs
---
## What it must do

- Show other people's typing within about 200 ms
- End with everyone seeing the same text
- Keep working offline and merge later
- Keep a history

Your own typing must appear instantly, before the server has heard about it. That one requirement makes everything else hard.

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Changes | 100,000 open documents × 3 people × 2 a second | 600,000 a second |
| Changes in one document | 3 × 2 | 6 a second |

The total is large, but each document is small and separate. **One document fits easily on one machine**, so shard by document.

## The problem

The text is `CAT`. Ana inserts `S` at position 3, meaning the end. At the same moment, Ben deletes position 0. If Ana's change is applied after Ben's without adjusting it, position 3 no longer exists.

## Two answers

**Operational transformation (OT).** A server puts changes in order and *adjusts* each one for those it hadn't seen. Ana's "insert at 3" becomes "insert at 2".

**CRDTs.** Give each character a permanent ID, and say "insert after character `a7`" instead of using positions. Any order of arrival gives the same result, without a server deciding.

| | OT | CRDT |
| --- | --- | --- |
| Needs a central server | In practice, yes | No |
| Long offline edits | Awkward | Natural |
| Size | Small | Extra data per character |
| Difficulty | Many subtle cases | Hard to write, easy to use from a library |

For a new product, choose a well-tested CRDT library such as Yjs or Automerge. Don't write either from scratch.

## The design

```sim collaborative-editor
Take one operations log down. Half of all documents stop saving.
```

1. Everyone editing a document connects to the same document server.
2. A change is shown locally at once, then sent.
3. The server appends it to the log, then sends it to the others.
4. Now and then it saves a **snapshot**, so opening a document doesn't replay years of typing.

## One owner per document

If two servers both think they own a document, its order splits. Use a lease from a [consensus](/learn/consensus) service, with a fencing number that the log checks. When a server dies, another takes the lease, loads the latest snapshot and replays the log.

## Cursors

Other people's cursors are nice to have and worthless a second later. Send them separately, never save them, and drop them first when busy.

## Undo

Undo must reverse *your* last change, not the latest change by anyone. So it's a new operation that cancels yours, and it goes through the same merging.

## What breaks

- **Merged but meaningless.** Two people rewrite one sentence, and the result has every letter but makes no sense. No algorithm fixes that. Showing cursors prevents most of it.
- **Too many people.** Beyond about 100 editors, make the rest viewers who receive updates in batches.
- **Permission removed mid-edit.** Check rights on each change, not only when opening.

## What we traded

We store far more than the visible text, so that no one ever has to wait for permission to type.
