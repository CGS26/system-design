---
title: Protecting data and privacy
summary: Encryption, keys, personal data and the right to be forgotten, as design decisions.
---
Assume that one day somebody will get a copy of some of your data. What you do now decides how bad that day is.

## Three states

| State | Threat | Protection |
| --- | --- | --- |
| **In transit** | Someone listening | TLS everywhere |
| **At rest** | Stolen disk or backup | Disk or database encryption |
| **In use** | A compromised server | Least access, field encryption |

Encrypting disks is easy and expected. It does nothing against someone with a valid login or an SQL injection hole, because the database decrypts for them. For the most sensitive fields, encrypt **in the application** before saving.

## Which tool?

| Need | Use | Don't use |
| --- | --- | --- |
| Hide data and read it later | AES-256-GCM or ChaCha20-Poly1305 | ECB mode, your own invention |
| Exchange keys, sign | Elliptic curve (X25519, Ed25519) | Old small RSA keys |
| Check nothing changed | HMAC, SHA-256 | MD5, SHA-1 |
| Store passwords | Argon2id, bcrypt | Any fast hash |

Use a well-known library at its highest level. "Don't write your own cryptography" includes combining correct pieces in your own way.

## Managing keys

Encryption turns a data problem into a key problem. A key beside the data protects nothing.

**Envelope encryption** is the standard answer:

1. A **master key** lives in a key management service (KMS) and never leaves it.
2. For each file or customer, make a **data key**.
3. Encrypt the data with the data key.
4. Ask the KMS to encrypt the data key, and store the result beside the data.

To read, ask the KMS to unwrap the key. You get central control, a log of each use, and quick rotation: change the master key and rewrap the small keys, without touching terabytes.

**Secrets** (passwords, API keys) go in a secrets manager. Prefer ones created on demand that expire in an hour. If one ever lands in a repository, replacing it is the only fix. Deleting the commit isn't.

## Searching encrypted data

You can't search what you can't read. For exact matches, store a keyed hash (HMAC) of the value alongside, called a **blind index**. It shows which rows are equal, so avoid it for fields with few values, such as gender.

## Tokenisation

Swap a card number for a meaningless stand-in, and keep the real one in a small, heavily guarded vault. The rest of your system never touches card data, so far less of it falls under the card industry's rules (**PCI DSS**). Best of all, let your payment provider be the vault.

## Personal data

Laws differ by country, and this isn't legal advice, but the common principles make good design:

| Principle | In practice |
| --- | --- |
| Collect less | Do you need the birth date, or only "over 18"? |
| One purpose | Don't reuse support emails for marketing |
| Limited time | Delete automatically, by a schedule |
| Access | Give people a copy of their data |
| Erasure | Delete it when they ask |
| Consent | Clear, optional, as easy to withdraw as to give |

GDPR in Europe is the best known. It requires reporting certain breaches within **72 hours**, and fines can reach 4% of worldwide revenue. India, Brazil, California and many others have their own.

## Really deleting

A person asks to be forgotten. Their data is in the database, replicas, cache, search index, warehouse, logs, event stream, backups, and three outside companies.

You need a **map of where personal data lives**. Make it before the first request. Then:

- One "delete user" event that every system handles and confirms
- Short lifetimes for logs
- **Crypto-shredding** for things that can't be edited, such as backups and event logs: encrypt each person's data with their own key, and delete the key

Some records, such as invoices, must be kept by law. Remove what you can and restrict the rest.

## Anonymous is harder than it looks

Removing names isn't enough. Birth date, sex and postcode together identified most Americans in a famous study. **Pseudonymised** data, with IDs instead of names, is still personal data. Stronger methods are grouping so that everyone matches at least *k* others, or adding calculated noise (**differential privacy**).

Never copy production data to test machines. Generate realistic data instead.

## Access by your own people

- No standing access to customer data. Grant it for an hour, for a reason, with a record.
- Let support staff act *as* a customer only with a visible marker and a log.
- Two people for dangerous actions.

## When it happens anyway

Decide in advance who leads, how you cut off access, how you keep evidence, who must be told and by when, and what you'll say. Practise once a year.

```quiz
Q: Your database disk is encrypted. An attacker uses SQL injection. What do they see?
- Encrypted bytes
* Everything, in the clear
- Nothing
> The database decrypts for anyone who can run queries. Disk encryption is for stolen disks.
Q: Events can't be edited, but a user must be erased. How?
- Rewrite the whole log
* Encrypt their data with their own key and delete that key
- Refuse the request
> Without the key, the remaining bytes are meaningless wherever copies exist.
```
