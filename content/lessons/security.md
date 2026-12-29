---
title: Security in the design
summary: The decisions that are cheap on the whiteboard and very expensive later.
---
Security features bolted on late tend to leave gaps. These choices belong in the first sketch.

## Who are you, and may you?

**Authentication** establishes who someone is. **Authorisation** decides what they may do. The commonest serious flaw in web apps is doing the first and forgetting the second:

```http
GET /invoices/1041
```

You're signed in, so you get invoice 1041. Is it yours? Check ownership on every request, on the server, close to the data.

## Sessions or tokens

| | Server session | Signed token (JWT) |
| --- | --- | --- |
| Check | Look it up | Verify the signature |
| Sign someone out now | Delete the row | Hard until it expires |
| Suits | Most web apps | Calls between services |

A common mix is a token that lasts minutes, plus a refresh token that can be cancelled.

## Defence in layers

- **Encrypt in transit** everywhere, including between your own services.
- Use **least privilege**: give each person and service only the access it needs.
- **Encrypt at rest**, and remember it protects stolen disks, not stolen passwords.
- **Hash passwords** with Argon2 or bcrypt, never a fast hash such as SHA-256.
- **Give each service the least access** that works. The report generator doesn't need write access.
- **Keep secrets** in a secrets manager, not in code, and change them regularly.
- **Treat all input as hostile.** Use parameterised queries, always.

## Draw the trust boundaries

On your diagram, mark each place where data crosses from something you don't control to something you do. At each line, ask who could be lying, what they could read and what they could break. That's threat modelling, and twenty minutes of it finds most of the large problems.

> **Remember:** the easiest data to protect is data you never collected.

## The usual ways in

| Attack | How it works | Defence |
| --- | --- | --- |
| **SQL injection** | Input becomes part of a query | Parameterised queries |
| **Cross-site scripting (XSS)** | Someone's script runs in your page | Escape output, content security policy |
| **Cross-site request forgery (CSRF)** | Another site makes your browser act | `SameSite` cookies, tokens |
| **Broken access control** | Changing an ID shows others' data | Check ownership every time |
| **Server-side request forgery (SSRF)** | Your server is tricked into calling internal addresses | Allow only listed destinations |
| **Stolen passwords** | Passwords reused from other sites | Second factor, passkeys, limits |
| **Vulnerable packages** | A library you use has a hole | Update automatically, scan |
| **Leaked secrets** | A key ends up in a repository | Secrets manager, scanning, rotation |

Broken access control is at the top of OWASP's list, and no scanner finds it reliably, because only you know who should see what.

## Never trust the network

The old idea was a strong wall with trust inside it. Once one machine is taken, everything is open. **Zero trust** checks every call, wherever it comes from:

- Services prove who they are to each other, with **mutual TLS** or signed tokens.
- Each may call only what it needs.
- Being "on the internal network" gives no rights.

You can add this gradually. Start with the database and whatever holds personal data.

## Limiting the damage

Assume that something will be broken into, and ask what it reaches.

- **Network segments**: the public web servers can't reach the billing database directly.
- **Separate accounts** for production, testing and backups.
- **Short-lived credentials** instead of keys that last for years.
- **Backups that production can't delete**, against ransomware.

## Threat modelling with STRIDE

For each arrow on your diagram, go through six questions:

| Letter | Threat | Question |
| --- | --- | --- |
| S | Spoofing | Could someone pretend to be another? |
| T | Tampering | Could data be changed on the way? |
| R | Repudiation | Could someone deny having done it? |
| I | Information disclosure | Could data leak? |
| D | Denial of service | Could it be overwhelmed? |
| E | Elevation of privilege | Could someone gain rights? |

Write down what you decide *not* to fix as well, and why.

## Audit logs

Record who did what, to what, when and from where, for sign-ins, permission changes, data exports and administrator actions. Send them somewhere the people being logged can't edit. You'll need them on the worst day of the year.

## Your suppliers are part of it

Most of the code you run was written by others. Pin exact versions, let a tool propose updates, and look at what a new package brings with it. Protect the build system as carefully as production, because anyone who controls it controls everything you ship.

## Where to go next

- [Identity](/learn/identity): sign-in, OAuth, tokens and permissions
- [Protecting data](/learn/data-protection): encryption, keys and privacy law
- [Attacks and abuse](/learn/abuse): floods, bots and fake accounts

## Proof in both directions

Ordinary TLS proves the server to the client. In **mTLS** (mutual TLS), the client shows a certificate too, so each service knows exactly which service is calling. A [service mesh](/learn/containers) can handle the certificates for you and replace them every few hours.

```quiz
Q: An attacker changes the ID in a URL and sees another customer's order. What was missing?
- HTTPS
* A check that this user may see this order
- A longer ID
> Hard-to-guess IDs help a little, but links get shared. Only an authorisation check fixes it.
Q: Your server fetches images from addresses that users supply. What's the particular danger?
- Large images
* It can be pointed at internal services that only your servers can reach
- Slow downloads
> This is SSRF. Allow only public addresses, check again after redirects, and run the fetcher in an isolated network.
```
