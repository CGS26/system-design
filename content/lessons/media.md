---
title: Images, audio and video
summary: Transcoding, adaptive streaming, live video and image resizing without paying twice for every byte.
---
Media is most of the internet's traffic. The code is simple, but the bytes are heavy, so small choices show up on the bill.

## The path of an upload

1. The browser asks your API for permission and gets a [signed URL](/learn/cdn).
2. It uploads straight to object storage, in resumable parts.
3. The finished file raises an event, which goes on a queue.
4. Workers check it, convert it and write the results.
5. The database marks it ready, and a CDN serves it.

Your app servers never touch the file. Until step 5, show "processing", and offer the lowest quality as soon as it exists.

Here is the whole path. Take the CDN down and see what reaches the origin.

```sim video
```

## Why a video must be converted

A phone records one large file. Viewers have small screens, old televisions and poor signal. **Transcoding** turns the original into versions that suit each one.

A **codec** is the method of compression. A **container**, such as MP4, is the box that holds the video, sound and subtitles.

| Codec | Size for equal quality | Plays on |
| --- | --- | --- |
| H.264 | The baseline | Nearly everything |
| H.265 | Up to half | Many devices, with licence fees |
| VP9 | Up to half | Most browsers |
| AV1 | Smaller still | Newer devices, slow to encode |

Make H.264 for everyone. Add AV1 for videos that are watched a lot, because encoding costs once and bytes cost at every view.

## Splitting the work

Converting two hours of film on one machine takes hours. Cut it into pieces of a few seconds, convert the pieces on hundreds of machines, and join them. A failed piece is retried alone. This suits cheap machines that may be taken away at any moment, called [spot instances](/learn/cost).

Cuts must fall on a **keyframe**, a complete picture that doesn't depend on others.

## Adaptive streaming

Playing one big file means stopping whenever the network slows. **Adaptive bitrate** streaming avoids it.

```text
1080p   5.0 Mbit/s   seg1  seg2  seg3 ...
 720p   2.8 Mbit/s   seg1  seg2  seg3 ...
 360p   0.8 Mbit/s   seg1  seg2  seg3 ...
```

Each quality is cut into segments of 2 to 6 seconds, starting at the same moments. A small text file, the **manifest**, lists them. The *player* measures its own speed and chooses the quality of the next segment. Your server only hands out files, which is exactly what a CDN is good at.

**HLS** and **DASH** are the two common formats. Apple devices prefer HLS.

Start with a low quality, so that something appears quickly, then climb. Viewers forgive a soft picture for two seconds. They don't forgive a spinner.

## Do the sums

One hour at 5 Mbit/s is about 2.25 GB. A million hours of viewing a month is 2.25 PB. At an illustrative $0.02 per GB, that's $45,000. Reducing the bitrate by 20% saves $9,000 *each month*. This is why large sites tune the encoding for each title: a cartoon needs far fewer bits than a football match.

## Live

| Method | Delay | Audience |
| --- | --- | --- |
| HLS or DASH | 10 to 30 s | Millions |
| Low-latency HLS | 2 to 5 s | Millions |
| WebRTC | Under 0.5 s | Calls. Larger with special servers |

Less delay means a smaller buffer, so more stalls and more cost. Ask what's needed. A lecture is fine at 20 seconds. An auction isn't.

With a million people watching live, everyone wants the *same new segment* within a second or two. A CDN must merge those requests into one to your origin, or you'll get a [stampede](/learn/caching).

## Group calls

If each of ten people sends video to the other nine, everybody uploads nine copies. A **selective forwarding unit** (SFU) takes one upload from each and passes it to the rest. People send two or three sizes, and the SFU gives each viewer the one that fits. Mixing everything into one picture on the server is possible, but it costs far more.

## Images

A 4 MB photo shown at 300 pixels wide wastes nearly all of its bytes. Two ways to resize:

- **When uploaded**: make a fixed set of sizes. Simple. Adding a size later means redoing everything.
- **When requested**: a service resizes and the CDN keeps the result. Flexible. Limit the allowed sizes, or an attacker can ask for thousands of different ones and keep your servers busy.

Offer AVIF or WebP with a JPEG fallback. Remove hidden data from photos, which often includes the exact place they were taken.

## Never trust a file

A file called `cat.jpg` may be anything. Check what's inside, not the name. Convert in a sandbox with no network and limits on time and memory, because media libraries have a long history of security holes. A tiny file can also unpack into a gigantic image, so check the dimensions first. Serve uploads from a separate domain.

## Protecting paid video

Signed URLs that expire stop casual sharing. **DRM** encrypts segments and gives keys only to approved players, and film studios insist on it. Neither stops someone filming the screen.

> **Remember:** convert once, cut into small segments, let the player choose, and let the CDN do the carrying.

```quiz
Q: Who decides that a viewer should drop from 1080p to 720p?
- The origin server
- The CDN
* The player on the viewer's device
> Only the player knows how full its buffer is and how fast segments arrive.
Q: Your image service accepts any width and height in the URL. What's the risk?
* Someone requests thousands of sizes, each one a new conversion
- The images look wrong
- Browsers refuse them
> Every new size misses the cache and costs CPU. Allow only a fixed list, or sign the URLs.
```
