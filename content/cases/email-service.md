---
title: Email service
ask: Send, receive, store and search mail for hundreds of millions of people.
level: Advanced
kind: Messaging
focus: Storage, search, deliverability
---
## What it must do

- Accept mail from any server on the internet
- Never lose a message once it's accepted
- Search years of mail quickly
- Keep spam out

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Arriving mail | 200M users × 40 ÷ 86,400 | 93,000 a second |
| New text a year | 200M × 40 × 50 KB × 365 | 146 PB |
| Mailbox opens | 200M × 10 ÷ 86,400, × 2 for peak | 46,000 a second |

Writes outnumber reads, which is unusual. Storage dominates the cost.

## Interface and data

Mail between companies uses SMTP, a protocol from 1982. Your own apps should use an ordinary API.

Split each message in two. The body and attachments never change, so they go to object storage. The part that changes, such as read, starred and labels, is a small row stored by user:

`user_id | received_at | message_id | from | subject | labels | read`

Everything about one mailbox sits on one shard. Opening the inbox is then a single range read, newest first.

## The design

```sim email-service
Take the scanning workers down. Mail still arrives and waits safely.
```

1. The receiving server checks the sender, stores the raw message, and only then says "250 OK".
2. A queue passes it to scanning for spam and viruses.
3. Workers write the mailbox row and update the search index.
4. Open apps hear about it through a live connection.

That "250 OK" is a promise. The other server deletes its copy when it hears it, so store first and answer second. If you're overloaded, answer "try later". Mail servers retry for days.

## Storing attachments once

A 10 MB file sent to 500 colleagues shouldn't be 5 GB. Name each attachment by the hash of its contents and keep one copy, with a count of who refers to it. Delete it when the count reaches zero, after a delay in case you counted wrong.

## Search

Each person searches only their own mail, so give each mailbox its own small index on the same shard. It's always in step with the mail, and one search touches one machine. Most people rarely search, so indexes for quiet accounts can sit in cheap storage.

## Being believed when you send

Large providers judge you by reputation. Three DNS records prove who you are: SPF lists your servers, DKIM signs each message, and DMARC says what to do when either fails. Send marketing and receipts from different addresses, so a disliked campaign doesn't sink password resets. Stop sending to addresses that bounce.

## What breaks

- **One user gets a million messages.** Limit per mailbox, or their shard slows for its neighbours.
- **A spam rule is wrong.** Move mail to a spam folder, not to nowhere. People can then rescue it, and that teaches the filter.
- **A crash between storing and queueing.** Scan for stored messages with no mailbox row, and queue them again.

## What we traded

New mail appears a second or two after it's accepted. In return, no failure in scanning or search can lose it.
