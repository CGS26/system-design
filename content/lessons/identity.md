---
title: Sign-in, tokens and permissions
summary: Passwords, passkeys, OAuth, single sign-on and access rules, without the jargon fog.
---
Two questions, often confused. **Authentication**: who are you? **Authorisation**: what may you do?

## Proving who you are

| Method | Strength | Notes |
| --- | --- | --- |
| Password | Weak alone | Reused, guessed, phished |
| Code by SMS | Fair | Numbers can be hijacked |
| Authenticator app | Good | Can still be phished |
| **Passkey** | Best | Can't be phished |
| Emailed link | As good as their email | Simple |

**Passkeys** work with a key pair. The private key never leaves the person's device, and the site stores only the public one. Signing in means signing a challenge, after a fingerprint or a PIN. The browser ties each key to the real domain, so a fake site gets nothing, and there's no password database to steal.

If you must have passwords: hash with **Argon2id** or bcrypt, check new ones against known leaked lists, require length rather than odd symbols, limit attempts, and give the same message whether the email or the password was wrong.

**Recovery is part of sign-in.** An attacker who can reset an account doesn't need its password. Treat that flow with equal care.

## Staying signed in

**Server sessions.** A random ID in a cookie, with the details on your side. You can end it instantly.

```http
Set-Cookie: session=…; HttpOnly; Secure; SameSite=Lax; Path=/
```

`HttpOnly` hides it from scripts, `Secure` requires HTTPS, and `SameSite` blocks most cross-site tricks. Make a new ID at sign-in, so that nobody can plant one beforehand.

**Signed tokens (JWT).** The facts themselves, signed:

```json
{ "iss": "https://id.example", "sub": "u_81", "aud": "orders-api", "exp": 1772620800, "scope": "orders:read" }
```

Any service can check it without a lookup. But it's *signed, not encrypted*, so anyone can read it. And it can't easily be cancelled.

When checking one, verify the signature with an algorithm **you** chose (never the one named inside), plus the issuer, audience and expiry. Skipping the audience lets a token meant for one service work on another.

**The usual mix:** an access token for 5 to 15 minutes, and a refresh token kept on the server side or in a secure cookie. Change the refresh token at each use. If an old one appears again, somebody copied it, so end the session.

For an ordinary website, a plain session cookie is simpler and safer than storing tokens in the browser.

## OAuth and OpenID Connect

**OAuth 2.0** lets an app act for you *without your password*: "allow this printing service to read your photos". **OpenID Connect** adds identity on top: "sign in with Google".

The flow to use is **authorisation code with PKCE**:

1. The app sends you to the provider, along with a hash of a secret it just made.
2. You sign in *there* and agree.
3. The provider sends you back with a short-lived code.
4. The app swaps the code, plus the original secret, for tokens.

PKCE means that a stolen code is useless. A `state` value ties the answer to your request. Register exact return addresses, since loose matching has caused many breaches.

For machine to machine, with no person involved, use **client credentials**.

## Single sign-on for companies

This is **single sign-on** (SSO). Employees sign in once with their company and reach everything. **SAML** is the older XML form, still widely required. **OIDC** is the modern one. **SCIM** creates and, more importantly, *removes* accounts automatically when people leave.

Don't write SAML yourself. Its XML signatures are notoriously easy to check wrongly.

## Deciding what's allowed

| Model | Rule looks like | Good for |
| --- | --- | --- |
| **RBAC** (roles) | Editors may publish | Most apps |
| **ABAC** (attributes) | Managers may approve under £5,000 in their own region | Complex policies |
| **ReBAC** (relationships) | You can view it because you're in a group that owns its folder | Sharing, as in Drive |
| **ACL** (lists) | Ana: read, Ben: write | Single items |

Begin with a few roles and an ownership check. Test for *permissions* in code (`can("invoice.refund")`), not role names, so that roles can change without editing code.

Google's **Zanzibar** answers relationship questions at enormous scale from facts such as `folder:7#viewer@group:sales`. OpenFGA and SpiceDB are open versions.

## Where to check

- **Gateway**: is the token genuine?
- **Service**: may this person do *this* to *that*?
- **Database**: [row-level rules](/learn/multi-tenancy) as a last line.

Refuse by default. And check on the server every time. Hiding a button isn't security.

```sim signed-in
Take the identity service down. Nobody gets in.
```

## Between services

Don't pass a shared password around. Use **mutual TLS** or short-lived tokens issued by the platform. Pass along both *which service* is calling and *for which user*, so the last service can still check the person's rights.

## API keys

Make them long and random, with a prefix people and scanners can recognise (`shop_live_…`). Show them once, store only a hash, allow narrow scopes, and support two at a time so that customers can rotate without downtime.

## Buy or build?

Use a well-tested library or an identity provider. The number of ways to get this subtly wrong is large, and the cost of being wrong is total.

## More than one proof

**Multi-factor authentication** (MFA) asks for two different kinds of proof: something you know, something you have, something you are. From weakest to strongest: text message, code from an app, approval on a phone, passkey or security key. Only the last can't be handed to a convincing fake site.

```quiz
Q: What's the main drawback of a JWT that lasts 24 hours?
- It's slow to check
* You can't easily cancel it when an account is compromised
- It's encrypted
> No lookup means no chance to say no. Keep access tokens short and refresh them.
Q: Why can't a passkey be phished?
- It's a very long password
* The browser only uses it on the domain it was made for
- It's sent by SMS
> On a fake domain, there's no matching key to use, however convincing the page is.
```
