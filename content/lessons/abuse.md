---
title: Attacks, bots and abuse
summary: Floods, fake accounts, scrapers and stolen passwords, and how to push back without punishing real users.
---
As soon as something is on the internet, programs start testing it. Most aren't aimed at you in particular. They're trying every door.

## Denial of service

When it comes from thousands of machines at once, it's a **DDoS** attack: distributed denial of service.

| Kind | How | Stopped by |
| --- | --- | --- |
| **Volume** | Fill your connection with junk, up to terabits a second | Only a network bigger than the attack: a CDN or your cloud provider |
| **Protocol** | Use up connections, as in a SYN flood | SYN cookies, layer 4 protection |
| **Application** | Ordinary-looking requests to expensive pages | Limits, caching, cheap refusals |

The third is the hardest, because each request looks fine. 500 a second to a search that takes a second of CPU is enough.

**Amplification**: the attacker sends a small question to thousands of open servers, pretending to be you. They all send you large answers.

Prepare before it happens:

1. Put everything behind a CDN, and **don't let anyone reach your servers directly**. If your real address leaks, the shield is bypassed.
2. Cache as much as possible at the edge.
3. Make refusing cheap, at the first layer.
4. Know your most expensive endpoints, and limit them hard.
5. Have a switch for "under attack" mode, and know who may press it.
6. Limit autoscaling, or the attack goes to your bill instead.

```sim under-attack
20,000 junk requests a second reach the firewall. Compare the numbers before and after it.
```

## Stolen passwords

**Credential stuffing** tries email and password pairs leaked from other sites. Even if only 0.1% work, a million tries give a thousand accounts.

It comes slowly, from thousands of addresses, so limiting by address isn't enough. Combine:

- Limits per *account* as well as per address
- Checking passwords against known leaks
- A second factor or [passkeys](/learn/identity)
- An extra step when device, country and time all look new
- An alert when the *overall* failure rate rises

Don't lock accounts after a few failures. That lets anybody lock out anybody. Slow down or ask for more proof.

## Bots

Some are welcome (search engines), some are neutral, and some buy all the concert tickets in four seconds.

| Signal | Example |
| --- | --- |
| Network | Data centre address, known proxy |
| Technical | TLS fingerprint doesn't match the claimed browser |
| Behaviour | 40 pages in 10 seconds, always in order |
| Account | 200 sign-ups from one device |

No single one is proof. Add them into a **score**, then respond by degree: allow, slow down, challenge, block. Blocking outright teaches the attacker what you noticed.

CAPTCHAs annoy people and are solved by services for pennies. Invisible checks and a small amount of **proof of work** are kinder. Keep a visible challenge for doubtful cases, and make it accessible.

For scarce goods, change the *design*: a waiting room with random order, limits per payment card, tickets tied to names. See the [ticketing case](/cases/ticketing).

## Fake accounts and spam

- Ask for something that costs a little: a confirmed phone, a card, time.
- Give new accounts **small limits that grow** with good behaviour. It's among the most effective measures there is.
- Look at connections. Fifty accounts sharing a device, card or address are probably one person.
- Watch any feature that *sends messages for free*, such as invitations and password resets. Attackers use your good name to deliver their text. **SMS pumping** is the expensive form: fake sign-ups cause texts to numbers that earn the attacker money.

## Fraud

Score each payment by amount, history, device, and address. Allow, ask for extra proof, hold for a person, or refuse. Rules catch the known. [Models](/learn/ml-systems) catch combinations. Labels arrive late, because chargebacks take weeks.

Every refusal has a cost: real customers you turned away. Measure both.

## Harmful content

1. **Before posting**: match against databases of known illegal material.
2. **At posting**: automatic scoring, and hold what's doubtful.
3. **After**: let people report, and order the queue by *harm × reach*.
4. **Appeals**, because you'll make mistakes.

Know your legal duties for the worst categories. And look after the people who review it.

## Scraping

You can't stop someone from reading public pages. You can make it expensive with limits, by asking for sign-in on bulk views, and by offering a fair API, which removes the reason for much of it.

## Don't hurt real people

A whole university can share one address. People using screen readers behave unusually. Someone abroad looks suspicious. For each defence, estimate how many real users it stops, give them a way through, and test new rules by *recording* what they'd block before you switch them on.

```quiz
Q: Attackers try leaked passwords from 50,000 addresses, a few tries each. What works best?
- A limit per address
* Leaked-password checks and a second factor
- Locking accounts after 3 tries
> Each address stays below any limit. Locking lets attackers shut out your users.
Q: You're behind a CDN but an attack reaches your servers directly. What was missed?
* Your servers accept traffic from anywhere, not only from the CDN
- The cache time was too short
- Too few servers
> Accept only connections that prove they came through the CDN, and change the exposed address.
```
