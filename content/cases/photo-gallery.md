---
title: Photo gallery
ask: Let people upload photos and browse them quickly on a slow phone.
level: Beginner
kind: Media
focus: File uploads, thumbnails
---
## Words to know

- **Thumbnail**: a small version of a picture.
- **Signed link**: a web address that allows one specific action for a short time.

## What it must do

- Upload photos from a phone
- Show a grid of small pictures, and the large one when tapped
- Keep private albums private

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Uploads | 10,000 users × 5 a day | 50,000 a day |
| Storage | 50,000 × 3 MB | 150 GB a day, 55 TB a year |
| One screen of 30 photos | 30 × 3 MB | 90 MB |

That last row is the problem. Nobody waits for 90 MB. As 20 KB thumbnails, the same screen is 600 KB.

## The design

```sim photo-gallery
Take the resize workers down. Old photos still show. New ones wait for their thumbnails.
```

- **Object store** for the pictures
- **Database** for who owns each one, its album and its date
- **CDN** so pictures load from somewhere nearby
- **Queue and workers** to make smaller versions

## Uploading without blocking your server

A photo can take a minute to send on a weak signal. If it goes through your app server, that server is tied up for the minute. So let the phone send it straight to storage:

1. The phone asks: "may I upload a photo?"
2. The server checks who's asking and returns a **signed link**, valid for a few minutes.
3. The phone sends the picture directly to the object store.
4. The phone says "done", and the server adds a row and a resize job.

## Making small versions

A worker creates three sizes: 200, 800 and 2,000 pixels wide. It saves each under a predictable name, such as `81/200.webp`. Running the job twice gives the same files, so a retry is always safe.

Until the thumbnail exists, show a plain coloured box. Save the photo's width and height so the page doesn't jump about as pictures load.

## Two safety checks

- **Remove the location.** Phones write the place a photo was taken inside the file. Strip it before sharing.
- **Don't trust the name.** `cat.jpg` may not be a picture. Have the worker open it and save a fresh copy.

## What breaks

- **A worker crashes on a strange file.** Try a few times, then set the job aside and mark the photo as failed.
- **An upload never finishes.** Clean up unfinished files after a day.

## What we traded

We store each photo four times, and pages load a hundred times faster. Storage is cheap. Patience isn't.

```quiz
Q: Why not send uploads through the app server?
- It can't handle files
* Slow uploads would keep it busy for minutes doing nothing useful
- It would lose the photo
> The server only needs to give permission. Moving the bytes is work for the object store.
```
