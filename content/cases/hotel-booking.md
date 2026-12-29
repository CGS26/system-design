---
title: Hotel booking
ask: Let people search for rooms by date and book one, without selling the same room twice.
level: Intermediate
kind: Commerce
focus: Inventory by date, overbooking
---
## What it must do

- Search by city, dates and guests
- Show the right price and what's left
- Book, pay and cancel

Search may be slightly out of date. Booking may not.

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Rooms to track | 1M hotels × 20 room types × 500 days | 10 billion rows |
| Bookings | 1.5M a day ÷ 86,400 | 17 a second |
| Searches | 300 for each booking, × 3 for peak | 16,000 a second |

Bookings are tiny in number. The difficulty is being right, and the search traffic around them.

## Interface and data

Don't store a row per room. Guests book a *type* of room, and the hotel picks the actual one at check-in.

```sql
CREATE TABLE inventory (
  hotel_id bigint, room_type int, night date,
  total int, booked int,
  PRIMARY KEY (hotel_id, room_type, night)
);
```

A three-night stay touches three rows.

## The design

```sim hotel-booking
Empty the caches and watch the search index and database take the load.
```

1. Search uses an index of hotels, with rough availability copied in every few minutes.
2. The hotel page reads real inventory, cached for seconds.
3. Booking checks and changes inventory in one transaction.
4. Emails and partner updates go through a queue.

## Booking without overselling

```sql
UPDATE inventory SET booked = booked + 1
WHERE hotel_id = 7 AND room_type = 2
  AND night >= '2026-05-01' AND night < '2026-05-04'
  AND booked < total;
-- Must change exactly 3 rows. Otherwise roll back.
```

The checkout night isn't included. Always change nights in date order, so two overlapping bookings can't deadlock.

All rows for one hotel live on one shard, because a stay never spans hotels. That keeps the transaction local.

## Selling more than you have

Some guests cancel or never arrive, so hotels deliberately sell a few extra. Replace `booked < total` with `booked < total * 1.05`, and let each hotel choose the figure. It's a business rule in one place, not a bug to prevent. Somebody must own what happens when everyone turns up.

## Paying

Hold the room for ten minutes with an expiry time while the guest pays. Treat an expired hold as free whenever you read it, even if the clean-up job is late. Give each attempt a key, so pressing "Book" twice makes one booking. See [money and stock](/learn/money-and-stock).

## What breaks

- **The price changed during checkout.** Save the quoted price with the hold, and honour it until the hold ends.
- **The same room is sold on another site.** Partners each see their own copy. Send changes at once, keep a small number back, and expect a few clashes.
- **Payment works but the booking fails.** Take an authorisation first, confirm the room, then collect the money.

## What we traded

Search can show a hotel that has just sold out. Checking every result live would cost far more than the occasional apology.
