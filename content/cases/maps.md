---
title: Maps and directions
ask: Draw a map of the world at any zoom, and find the fastest route through live traffic.
level: Advanced
kind: Location
focus: Tiles, route finding
---
## What it must do

- Show a smooth map at any zoom
- Find the best route in under a second
- Take live traffic into account

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Tiles at zoom 17 | 4¹⁷ | 17 billion |
| Tile requests | 100M users × 50 ÷ 86,400, × 2 for peak | 116,000 a second |
| Route requests | 100M × 2 ÷ 86,400, × 3 for peak | 7,000 a second |
| Positions from phones | 10M driving ÷ 10 seconds | 1M a second |

Most of the planet is sea, so most tiles are identical and needn't be stored.

## Interface and data

```http
GET /tiles/14/8802/5373.pbf
POST /routes   { "from": [52.52, 13.40], "to": [48.14, 11.58], "leave": "now" }
```

## The design

```sim maps
Lower the CDN's hit ratio and watch the object store.
```

1. Tiles are made in advance, kept in object storage and served by a CDN.
2. Route servers keep the road network in memory.
3. Phones send positions into a stream, and workers turn them into a speed for each road.
4. New speeds reach the route servers every minute or two.

## Tiles

Zoom 0 is one square showing the world. Each level cuts every square into four. The phone works out which squares it needs from the position alone, so the server decides nothing and everything can be cached.

Send shapes, not pictures. A *vector tile* holds roads and names as data, and the phone draws them. It's smaller, turns smoothly, and changes language or colours without a new download.

## Finding a route

Roads form a graph: junctions joined by roads, each with a travel time. Dijkstra's algorithm explores outwards from the start until it reaches the end. A* does the same but prefers directions that lead closer. Across a country, both visit millions of junctions, which is too slow.

The answer is preparation. Long trips use main roads, so compute *shortcuts* in advance: "from this motorway junction to that one, 42 minutes". A search then climbs from small streets to shortcuts and back down, visiting hundreds of junctions. This family of methods is called contraction hierarchies.

Traffic spoils shortcuts, because their times change. Cut the map into regions and prepare each one alone. When a road slows down, only its own region's shortcuts are worked out again.

## Live traffic

A position is a dot with an error of several metres. *Map matching* decides which road it was on, using the dots before and after. Average many phones per road, and fall back to the usual speed for that hour when there are few. Trim the start and end of each trip, since they reveal where people live.

## What breaks

- **Everyone is sent down the same side street.** Spread suggestions over several good routes.
- **A closed road isn't known.** When drivers keep turning round at one point, flag it for a check.
- **No signal.** Download tiles and a small road graph with the route, so directions continue offline.

## What we traded

Hours of preparation and a lot of memory, so that a question about a million roads is answered in milliseconds.
