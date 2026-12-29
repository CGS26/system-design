---
title: Weather app
ask: Show the forecast for any city using somebody else's data, without a huge bill.
level: Beginner
kind: Data
focus: Caching, outside services
---
## Words to know

- **Third-party API**: a service run by another company that your app calls.
- **Time to live (TTL)**: how long a cached answer may be used.
- **Timeout**: the longest you'll wait for a reply.

## What it must do

- Show the current weather and a five-day forecast for a city
- Keep working if the weather provider has problems

## The numbers

Imagine the provider charges for each call.

| Quantity | Working | Result |
| --- | --- | --- |
| Requests from users | 1M users × 5 a day | 5 million a day, about 58 a second |
| Calls without a cache | One each | 5 million a day |
| Calls with a 10-minute cache | 500 cities × 144 | 72,000 a day |

A forecast doesn't change every second, and everyone in Pune gets the same one. So ask once and share the answer. That's **70 times** fewer calls.

## The design

```sim weather-app
Take the cache down. Look how many more calls reach the provider.
```

```js
async function forecast(city) {
  const saved = await cache.get(city);
  if (saved && saved.age < 600) return saved.data;
  try {
    const fresh = await provider.get(city, { timeout: 2000 });
    await cache.set(city, fresh, { keepFor: 86400 });
    return fresh;
  } catch {
    if (saved) return { ...saved.data, stale: true };
    throw new Error("forecast unavailable");
  }
}
```

There are two different times here. An answer is **fresh** for 10 minutes, but **kept** for a day. If the provider goes down, an old forecast marked "updated 2 hours ago" is far better than an error.

## Never call the provider from the browser

Your secret key would be visible to anyone who looks, and they'd spend your money. Always go through your own server.

## Cities, not coordinates

If you save answers by exact position, two people on one street get separate entries and the cache never helps. Round to the nearest city, or to a square of about 10 km.

## What breaks

- **The provider is slow.** The timeout protects you. Show the saved forecast.
- **Everyone asks as an entry expires.** Let one request refresh it while the rest use the old copy.
- **The provider closes or raises prices.** Keep its format in one file, so you can switch.

## What we traded

A forecast can be ten minutes old. In exchange the app is fast, cheap and works through the provider's bad days.

```quiz
Q: The provider is down and your saved forecast is an hour old. What should users see?
- An error page
* The old forecast, clearly marked with its age
- A blank screen until it returns
> Being honest about an old answer is nearly always more useful than having no answer.
```
