---
title: Ad click counting
ask: Count billions of ad clicks, show advertisers live totals, and bill the exact amount.
level: Advanced
kind: Data
focus: Stream processing, exact billing
---
## What it must do

- Record each click and send the person on their way
- Show totals by ad and minute, within a minute
- Produce a bill that survives an argument

Two readers want different things. A dashboard wants speed. An invoice wants accuracy.

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Clicks | 1 billion a day ÷ 86,400, × 5 for peak | 58,000 a second |
| Raw events | 1B × 100 bytes | 100 GB a day |
| Totals by minute | 2M ads × 1,440 at most | 2.9 billion rows a day |

Most ads get no clicks in most minutes, so the real number of rows is far smaller.

## Interface and data

```json
{ "click_id": "c_7f3", "ad": 88, "at": "2026-05-01T10:02:07Z", "country": "DE" }
```

The `click_id` is created when the ad is shown, and signed. It lets you spot repeats and forgeries.

## The design

```sim ad-clicks
Take the counting workers down for ten seconds, then bring them back. The stream catches them up.
```

1. The click service writes to a stream and redirects at once.
2. Counting workers add up clicks by ad and minute, and write totals to a fast store.
3. The raw events also go to a warehouse and are kept.
4. Each night, a batch job counts the raw events again. That result is the bill.

## Late events

A phone in a tunnel sends its click four minutes late. Count by the time it happened, not the time it arrived. Keep each minute open until a *watermark* passes: "we don't expect anything older than this". A few minutes suits a dashboard. Whatever arrives later is caught by the nightly count.

## Counting once

Streams deliver at least once, so a restarted worker sees some clicks again. Two defences:

- Save the totals and the position in the stream together, in one transaction. A restart then continues from exactly there.
- Write totals as "minute 10:02 is 418", not "add 5". Writing it twice changes nothing.

Repeats from the user's side, such as a double tap, are caught by remembering each `click_id` for a day.

## One huge ad

A football final sends half of all clicks to one ad, and one partition drowns. Split that ad's key into ten, such as `88#0` to `88#9`, count each apart, and add the ten together at the end.

## What breaks

- **The two counts differ.** They will. Watch the gap. Under 0.1% is lateness, and more means a bug.
- **Click fraud.** Filter obvious bots live. Look for patterns over days, and give refunds.
- **The stream fills up.** Keep a week of events, so a broken worker can be fixed and replayed calmly.
- **The stream is down.** Write clicks to a local file and still redirect. The advertiser paid for the visit.

## What we traded

We compute the same thing twice. That costs more, and it lets the live view be fast without ever being the basis for money.
