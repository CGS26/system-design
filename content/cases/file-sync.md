---
title: File storage and sync
ask: Keep a folder the same on every device, even with large files and bad connections.
level: Advanced
kind: Productivity
focus: Chunking, conflicts
---
## What it must do

- Upload and download files of any size
- Changes on one device appear on the others
- Keep older versions, and share folders

Never lose a file. Don't send what the other side already has.

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Users | 50M, storing 10 GB each | 500 PB |
| Changes | 50M × 10 a day × 3 for peak | 17,000 a second |
| Devices waiting for news | 2 for each user | 100 million |

File contents are enormous and simple. File *details* are small and complicated. Separate them.

## The design

```sim file-sync
Take the notify workers down. Files are safe, but other devices hear about them late.
```

- **Object store**: contents, in chunks named by their hash
- **Database**: names, folders, versions, and which chunks make up each file

## Chunks

Cut files into pieces of around 4 MB and name each by the SHA-256 of its contents. That gives you a lot:

- **Resume**: after a dropped connection, send only what's missing.
- **Small updates**: change one slide in a 200 MB deck and send one or two chunks.
- **No duplicates**: identical chunks are stored once.
- **Checking**: a chunk that doesn't match its name is damaged.

There's a catch. If you cut every 4 MB exactly, inserting one byte at the start shifts every chunk. **Content-defined chunking** cuts where the data has a certain pattern, so an insertion only affects the chunk around it.

Sharing chunks *between users* saves space but can reveal that someone else already has a file. Many services deduplicate only within an account.

## Uploading

1. The app sends the list of chunk hashes.
2. The server replies with those it doesn't have.
3. The app sends them straight to the object store.
4. The app commits: "file 9, version 5, is these chunks".

The commit is one small database transaction. Until it happens, no one sees a half-uploaded file.

## Telling other devices

Each account has a log of changes with increasing numbers. A device says "I'm at 412" and gets what followed. An open connection only carries a nudge: "something changed". If the nudge is lost, the device asks a little later anyway, so nothing depends on it.

## Conflicts

Two people edit the same file offline. Each commit says which version it started from. If that isn't the current version, there's a conflict.

For ordinary files, **keep both**: "budget (Ana's copy).xlsx". It's slightly annoying, and it never loses work. Merging automatically needs to understand the format, which is a different product.

## What breaks

- **Someone deletes a shared folder.** Deleting only hides it. Keep contents for 30 days.
- **Unused chunks.** A clean-up job removes chunks no version uses, after a long delay, so it can't race with an upload.
- **Metadata database.** Shard by account. Shared folders live with their owner.

## What we traded

We ask people to sort out rare conflicts themselves, and in return we never silently throw away their work.
