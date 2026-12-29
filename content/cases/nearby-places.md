---
title: Nearby places
ask: Show restaurants and shops close to someone, with ratings, as they move a map around.
level: Intermediate
kind: Location
focus: Spatial index, caching
---
## What it must do

- Find open places within a distance of a point
- Filter by type, price and rating
- Let people read and write reviews

Places change slowly. A new café appearing tomorrow is fine. A search that takes two seconds isn't.

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Searches | 50M users × 5 ÷ 86,400, × 3 for peak | 8,700 a second |
| Places | 200M × 1 KB | 200 GB |
| Location index | 200M × 30 bytes | 6 GB |

The index fits in one server's memory. That's the most useful fact here: every search server can hold all of it.

## Interface and data

```http
GET /places?lat=52.52&lng=13.40&radius=1000&type=cafe&cursor=...
```

Return enough to draw a list and pins. Photos and reviews load when someone opens a place.

## The design

```sim nearby-places
Take one replica down. Searches barely notice.
```

1. The search service turns the point into a map cell and its neighbours.
2. It reads the place IDs in those cells, then drops any outside the circle.
3. Details for the best 20 come from the cache.
4. Reviews are saved, then a worker updates the rating.

## Choosing a cell size

Fixed cells struggle, because central Tokyo has thousands of places in a square and a desert has none. Two answers work:

- **Several sizes at once.** Store each place under a short and a long geohash. Pick the length that suits the radius, and widen the search if too few come back.
- **A quadtree.** Split any square holding more than, say, 100 places into four. Busy areas get small squares. It lives in memory and is rebuilt from the database when a server starts.

Start with geohashes. An ordinary database index can hold them. See [maps and location](/learn/geospatial).

## Ratings

Averaging every review on each view is wasteful. Store a count and a sum on the place, and add to both when a review arrives. A worker does this from a queue, so a busy restaurant doesn't make reviewers wait for each other.

One five-star review shouldn't beat 400 reviews averaging 4.7. Pull small counts towards the overall average until there's enough evidence.

## Open now

Opening hours belong to the place's time zone, not the server's. Store weekly hours plus exceptions for holidays, and work out "open" at search time. A stored yes or no is wrong within hours.

## What breaks

- **The map is dragged quickly.** Every frame could be a request. Wait until movement stops, and round the position to a cell so that neighbours share cached answers.
- **A new index is bad.** Build it beside the old one, compare a sample of searches, then switch.
- **Fake reviews.** Limit by account age and look for bursts. Hide while checking, because deleting teaches the sender what you detect.

## What we traded

Every server keeps a full copy of the index and is a little out of date. In return, a search never leaves the machine to find candidates.
