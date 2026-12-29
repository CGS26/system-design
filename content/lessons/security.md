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
- **Encrypt at rest**, and remember it protects stolen disks, not stolen passwords.
- **Hash passwords** with Argon2 or bcrypt, never a fast hash such as SHA-256.
- **Give each service the least access** that works. The report generator doesn't need write access.
- **Keep secrets** in a secrets manager, not in code, and change them regularly.
- **Treat all input as hostile.** Use parameterised queries, always.

## Draw the trust boundaries

On your diagram, mark each place where data crosses from something you don't control to something you do. At each line, ask who could be lying, what they could read and what they could break. That's threat modelling, and twenty minutes of it finds most of the large problems.

> **Remember:** the easiest data to protect is data you never collected.

```quiz
Q: An attacker changes the ID in a URL and sees another customer's order. What was missing?
- HTTPS
* A check that this user may see this order
- A longer ID
> Hard-to-guess IDs help a little, but links get shared. Only an authorisation check fixes it.
```
