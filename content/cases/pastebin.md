---
title: Text sharing site
ask: Paste some text, get a link, and let anyone with the link read it until it expires.
level: Beginner
kind: Content
focus: Links, object storage
---
## Words to know

- **Object store**: cheap storage for files, each found by its name.
- **Expiry**: a time after which something is no longer valid.

## What it must do

- Save text up to 1 MB and return a link
- Show the text to anyone with the link
- Delete it after a time the author chooses

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| New pastes | 100,000 a day | 1.2 a second |
| Reads | 10 for each paste | 12 a second |
| Storage | 100,000 × 10 KB | 1 GB a day |

Traffic is light. Storage adds up slowly: about 365 GB a year if nothing expired.

## Interface and data

```http
POST /pastes     { "text": "…", "expires_in": 86400 }  → 201 { "id": "k3Pz81qW" }
GET  /pastes/k3Pz81qW
```

Split each paste in two:

- **Database**: `id`, `created`, `expires`, `size`. Small, and easy to search.
- **Object store**: the text itself, saved under the `id`.

You *could* keep the text in the database, and at first that's fine. But large values make backups slow and take memory from everything else. File storage is also several times cheaper.

## The design

```sim pastebin
Take the file store down. Which requests fail, and which still work?
```

To save: write the text to the object store **first**, then add the database row. If you crash in between, you have a stray file nobody can see. The other way round, you'd have a link to nothing.

## Making the link

Use 8 random letters and digits. That's 62⁸, about 218 trillion possibilities, so nobody finds pastes by guessing. Don't use 1, 2, 3: anyone could count through every paste on the site.

A random link is *hard to guess*, not *private*. People share links, so for real secrets you need sign-in.

## Expiry

Two steps work together:

1. **When reading**, check `expires`. If it has passed, answer "not found".
2. **Once an hour**, a job deletes old rows and files.

The first makes expiry exact. The second saves space, and nobody notices if it runs late.

## What breaks

- **Someone uploads harmful content.** Add a report button and a way to remove a paste quickly.
- **A script creates a million pastes.** [Limit](/learn/rate-limiting) how many each address can make.

## What we traded

We keep data in two places, which needs a little care about order, and get cheap storage and a small, quick database.

```quiz
Q: Why write the file before the database row?
- Files are faster
* A crash then leaves an unused file instead of a broken link
- The database needs the file size
> Order your steps so that a crash in the middle leaves the harmless kind of mess.
```
