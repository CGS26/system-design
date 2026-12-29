---
title: Connected devices
summary: MQTT, device shadows, safe updates and edge computing for millions of small, unreliable machines.
---
Thermostats, delivery trackers, factory sensors, cars. There may be millions, they're often offline, and you can't walk over and restart them. This field is known as the **Internet of Things**, or IoT.

## What's different

| | Web app | Devices |
| --- | --- | --- |
| Pattern | Mostly reads | Mostly writes |
| Connection | When someone's there | Always, or a few seconds a day |
| Failure | User reloads | Nobody notices for weeks |
| Update | Minutes | Weeks, and may break the device |
| Life | Months | Ten years or more |

## Do the sums first

A million devices reporting every 10 seconds is 100,000 writes a second. At 100 bytes each, that's 10 MB a second, or about 860 GB a day.

Then ask whether you need it. Reporting only when the temperature changes by half a degree often cuts traffic by 90% or more. The cheapest message is the one not sent.

## MQTT

**MQTT** is a small publish-and-subscribe protocol made for weak networks. Its header can be 2 bytes, where HTTP needs hundreds. Devices keep one connection open to a **broker** and publish to topics:

```text
fleet/truck-81/position
fleet/truck-81/commands
fleet/+/position          <- "+" matches any one truck
```

You choose how hard it tries for each message:

| Level | Promise | Use |
| --- | --- | --- |
| 0 | At most once | Readings where the next one is coming anyway |
| 1 | At least once | Most things. Handle duplicates |
| 2 | Exactly once between device and broker | Rarely worth it |

Two features matter a lot. A **retained message** gives new subscribers the latest value at once. A **last will** is a message the broker sends for a device that vanishes, so you know that it's gone.

## The path of the data

```text
device -> broker -> stream -> live alerts
                           -> time-series database (recent)
                           -> object storage (everything)
```

The broker handles connections. The [stream](/learn/event-streams) absorbs bursts and lets each reader go at its own pace. Use the device ID as the key, so one device's readings stay in order.

Keep raw readings for days, one-minute averages for months, and hourly ones for years.

A stream feeding several readers. Take one down, and the others carry on.

```sim event-backbone
```

## Device shadows

You want to set a thermostat to 21°, but it's asleep. Keep a copy of its state on the server, called a **device shadow** or **digital twin**:

```json
{ "desired":  { "target": 21 },
  "reported": { "target": 19, "seen": "2026-03-04T10:12:00Z" } }
```

The app writes *desired*. When the device wakes, it reads the difference, acts and writes *reported*. The app can honestly say "waiting for the thermostat".

Notice that it says "be at 21", not "go up by 2". Describing the goal is safe to repeat. A step isn't.

## Time and late data

Device clocks are often wrong, sometimes by years after a battery change. Record both when the device says it happened and when you received it. A lorry leaving a tunnel sends an hour of old readings at once, so everything after the broker must accept [late events](/learn/batch-and-stream).

## Computing at the edge

Some decisions can't wait for the cloud. A machine about to break should stop in milliseconds, even with the internet down. **Edge computing** does the work on or near the device.

- **On the device**: safety, filtering
- **On a gateway in the building**: joining several sensors, storing data during an outage
- **In the cloud**: history, learning, the view over everything

A camera that sends "3 people at 10:12" in place of video saves nearly all the bandwidth, and protects privacy too.

## Updating without breaking them

A failed web release is rolled back in a minute. A failed device update may mean sending a person with a screwdriver.

1. **Sign** the software, and let the device check the signature.
2. Keep **two slots**. Write the new version to the empty one, then switch.
3. If it doesn't start and report within minutes, it **returns to the old one** by itself.
4. Release to 1%, then 10%, then all, and watch for devices that go quiet.
5. Spread downloads over hours, and wait for a charged battery.

## Security

Cheap devices with a shared default password have been used in some of the largest attacks ever seen.

- Give each device **its own key**, placed at the factory, ideally in a protected chip.
- Let a device publish and read only *its own* topics.
- Be able to block one device without touching the others.
- Decide how many years you'll provide updates, and say so.

Suppose that someone takes one apart and reads its key. They should get one device, not the fleet.

## When they all come back

After a power cut, a million devices reconnect in the same minute, each with a costly TLS handshake. Build a random delay into the device, growing with each failure. You can't add it later to a device that can't reach you.

## Knowing they're alive

Silence is the main symptom. Track when each was last heard from, and alert when an unusual *share* goes quiet, by version, region and network. One quiet sensor is a flat battery. Ten thousand on one version is your fault.

> **Remember:** describe the state you want, expect silence and late data, and never ship an update that can't undo itself.

```quiz
Q: Why store "target: 21" and not send "raise by 2"?
* The goal can be applied late or twice with the same result
- It's shorter
- Devices can't add
> Setting a goal is idempotent. A step applied twice gives 23 or 25.
Q: A power cut ends and your broker collapses each time it restarts. Why?
- The broker is too old
* Every device reconnects at once
- The devices are under attack
> Add growing, random delays on the devices, and limit new connections at the broker.
```
