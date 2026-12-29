---
title: Video streaming
ask: Let people upload videos and watch them smoothly on any device and connection.
level: Intermediate
kind: Media
focus: CDN, background processing
---
## What it must do

- Upload large videos reliably
- Play within two seconds, without stopping to buffer
- Work on slow phones and large televisions

Watching has to be excellent. Processing an upload may take minutes.

## The numbers

100 million daily viewers watch 30 minutes each at about 5 Mbit/s. 500,000 videos are uploaded daily.

| Quantity | Working | Result |
| --- | --- | --- |
| Watching at once | 100M × 30 min ÷ 1,440 min × 3 | 6 million at peak |
| Outgoing traffic | 6M × 5 Mbit/s | 30 Tbit/s |
| New originals | 500,000 × 300 MB | 150 TB a day |

30 Tbit/s decides the design. No group of app servers sends that. This is a CDN with a website attached.

## The design

```sim video
Lower the CDN's share by taking it down, and watch the origin disappear.
```

There are two separate systems. **Upload** is slow, heavy and done in the background. **Playback** is light and constant. They meet only at the file store.

## Uploading

1. The app asks for permission to upload.
2. The API returns signed links, one for each chunk of about 10 MB.
3. The phone sends chunks *straight to the object store*. If the connection drops, it resends only the missing chunk.
4. When all have arrived, a job goes on the queue.

Video never passes through your app servers.

## Preparing

Workers cut the video into pieces a few seconds long and encode each at several qualities. Pieces are independent, so a hundred workers can share one film. A final step writes a **manifest** listing every piece at each quality.

Encode the popular formats first so the video can be watched sooner, then the rest. For videos few people watch, skip the expensive formats.

## Playing

The player reads the manifest, then fetches pieces one by one. It measures its own speed and picks the quality of the next piece to match. This is **adaptive streaming** (HLS or DASH), and it's plain files over HTTP, so any CDN can serve it.

Views are very uneven. Popular videos are nearly always at the edge. Push expected hits out early, and let the long tail come from the store.

## What breaks

- **A CDN fails.** Large services use two or more, and the player switches between them.
- **A worker dies halfway.** Its piece goes back on the queue. The output has a fixed name, so doing it twice does no harm.
- **View counts.** Batch them through a stream. Nobody minds if the count is a minute old.

## What we traded

We store each video many times over, because storage is cheaper than making people wait. New uploads take minutes to appear.
