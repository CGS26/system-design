---
title: Location and maps
summary: How to find what's nearby without measuring the distance to everything.
---
"Restaurants near me" looks simple. With 50 million places, you can't measure the distance to each one.

## Why an ordinary index fails

An index on latitude finds a band right round the world. One on longitude finds another. Each contains millions of points, and combining them is slow. You need a way to make "near on the map" mean "near in the index".

## Geohash

Cut the world in half, note 0 or 1, and repeat, alternating between the two directions. Write the bits as letters. Each extra letter means a smaller box:

| Length | Box size, roughly |
| --- | --- |
| 4 | 39 × 20 km |
| 5 | 5 × 5 km |
| 6 | 1.2 × 0.6 km |
| 7 | 150 × 150 m |

Places that share a beginning are close, so "nearby" becomes a prefix search, which any database can do.

**The catch**: two places on either side of a box edge can be a metre apart with completely different codes. So always search the box *and its eight neighbours*, then measure the real distance.

## Quadtree

Begin with one square. If it holds more than, say, 100 points, split it into four. Repeat. Cities get tiny squares and oceans get huge ones.

It adapts to crowding, which fixed boxes don't. It usually lives in memory and must be rebuilt or adjusted as things move.

## S2 and H3

- **S2** (Google) projects the globe onto a cube and numbers the cells along a curve that keeps neighbours close. It handles the poles properly and covers any shape with cells of mixed sizes.
- **H3** (Uber) uses hexagons. All six neighbours are the same distance away, which suits movement, demand and pricing.

## R-tree

Groups nearby *shapes* into boxes within boxes. This is what PostGIS uses, through GiST indexes. It handles roads and borders, not only points:

```sql
SELECT name FROM places
WHERE ST_DWithin(location, ST_MakePoint(77.59, 12.97)::geography, 2000)
ORDER BY location <-> ST_MakePoint(77.59, 12.97)::geography
LIMIT 20;
```

## Which one?

| Situation | Use |
| --- | --- |
| Up to tens of millions of places, any database query | PostGIS |
| A key-value store, simple nearby search | Geohash |
| Fast-moving points in memory | Geohash or H3 cells in Redis |
| Uneven density, in memory | Quadtree |
| Demand, prices, movement by area | H3 |

```lab geohash
```

## Things that move

Places change rarely. Drivers report every few seconds.

```sim ride-hailing
Push the traffic up. Matching riders to drivers fills up first.
```

- Keep only the **latest** position in memory, with a short expiry so that lost drivers disappear.
- Save by cell: `cell → set of drivers`. A move within a cell changes nothing. A move across an edge is one removal and one addition.
- Send the full trail to a [stream](/learn/event-streams) for later use.

The [ride hailing case](/cases/ride-hailing) builds on this.

## Measuring distance

- Straight-line distance on a globe uses the **haversine** formula. A flat approximation is fine for a few kilometres.
- Longitude degrees shrink towards the poles. One degree is 111 km at the equator and about 56 km at 60° north. Forgetting that gives oval "circles".
- People care about **travel time**. A shop 300 m away across a river might be 5 km by road. Use straight lines to shortlist, then a routing engine for the final few.

## Fences

"Tell me when the van enters this area." First find which cells the area covers. Then for each update, look up the cell and check exact shapes only for the areas that touch it. Require two readings in a row, because GPS jumps about.

## Serving a map

Maps are cut into square **tiles** for each zoom level. At level z there are 4ᶻ of them, so level 14 has 268 million. Most show empty sea. Tiles are the same for everyone, so a [CDN](/learn/cdn) carries nearly all the traffic. **Vector** tiles send shapes instead of pictures, which are smaller and can be restyled on the device.

## Splitting by place

Sharding by region keeps nearby queries on one machine, but Tokyo is far busier than the Pacific. Use small cells, many per machine, and move them when load changes.

## Privacy

A handful of location points can identify a person. Round positions, delete trails early, and never return another user's exact position when "about 2 km away" would do. Even distances can be used to work out where someone is, by asking from three places.

## Finding a route

A road map is a graph: junctions joined by roads, each with a travel time. **Dijkstra's algorithm** explores outwards from the start, nearest first, until it reaches the goal. **A\*** (say "A star") does the same, but prefers directions that head towards the goal, so it looks at far less.

For a whole country that's still too slow. Real services prepare shortcuts between major junctions in advance, known as **contraction hierarchies**, and answer in milliseconds. Live traffic changes the times, so the shortcuts are refreshed every few minutes.

```quiz
Q: With geohash, why search the neighbouring boxes as well?
- To get more results
* Something very close may be just across the edge of the box
- Because boxes overlap
> Nearness in the code implies nearness on the map, but not the other way round.
```
