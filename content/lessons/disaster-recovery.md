---
title: Backups and disaster recovery
summary: Deleted tables, lost regions, ransomware. How to be certain you can come back.
---
[Replication](/learn/replication) protects you when a machine dies. It does nothing when someone runs `DELETE` without a `WHERE`, because every copy obeys within a second.

## Two numbers to agree on

- **RPO** (recovery point): how much recent work may be lost? "Five minutes."
- **RTO** (recovery time): how long may we be down? "One hour."

They aren't technical choices. Ask the business what an hour costs, then show the price of each level.

| Strategy | RPO | RTO | Cost |
| --- | --- | --- | --- |
| **Backup and restore** | Hours | Hours to a day | Low |
| **Pilot light**: data copied, servers off | Minutes | An hour or so | Low to medium |
| **Warm standby**: a small running copy | Seconds to minutes | Minutes | Medium |
| **Active-active** | Near zero | Near zero | Double or more |

Different systems can have different levels. Payments and the staff lunch menu needn't match.

## What to defend against

| Event | What saves you |
| --- | --- |
| Disk or server dies | Replicas |
| Zone lost | Copies in other zones |
| Region lost | Copies in another region |
| Someone deletes data | Point-in-time recovery |
| A bug damages data slowly | Older backups, kept for weeks |
| Ransomware, stolen admin account | Copies nobody can delete |
| Provider closes your account | A copy elsewhere |

Many plans cover only the first three. The middle ones happen more often.

## Kinds of backup

- **Full**: everything. Simple, slow, large.
- **Incremental**: only what changed since the last. Small, and needs the whole chain to restore.
- **Snapshot**: an instant picture of a disk. Quick, and usually in the same account as the original.
- **Logical**: exported as SQL or files. Slow, and works across versions.

**Point-in-time recovery** keeps a full backup plus the continuous [log](/learn/storage-engines). Restore the backup, then replay to 14:31:59, one second before the mistake. For any important database, turn this on.

A database backup must be **consistent**. Copying its files while it runs gives you a broken copy. Use its own tools.

## The 3-2-1 rule

**Three** copies, on **two** kinds of storage or accounts, with **one** somewhere else. Today, add: one that **can't be changed**.

Object stores can lock files for a set time so that nobody, not even an administrator, can delete them. Keep that copy in a *separate account* with different credentials. Ransomware groups look for backups first.

Keep, for example, daily ones for a month, weekly for three, and monthly for a year. A slow corruption may go unnoticed for weeks. Balance that against [privacy rules](/learn/data-protection).

## Test the restore

> Nobody wants backups. They want restores.

In 2017, GitLab lost about six hours of data when an engineer deleted the wrong directory. Several backup methods turned out not to be working, and nobody had noticed. They published the whole story, which helped everyone else.

- **Every day**, automatically: restore the latest backup to a scratch server and run some checks. Is the newest row recent? Is the row count plausible?
- **Every quarter**: a person restores using only the written steps, with a stopwatch.
- **Every year**: practise losing a region.

Time it. Copying 10 TB at 500 MB a second takes 5.5 hours, before replaying any log. If your RTO is one hour, you've just learned your plan doesn't work.

## Restoring one thing

"Please bring back the project I deleted on Tuesday" is far more common than a disaster. Restore to a *separate* server, then copy those rows. Better: keep deleted items for 30 days, so that nobody needs a backup.

## More than data

To rebuild elsewhere you also need:

- Infrastructure described in code
- Container images and code, copied to the other region
- Secrets and encryption keys. **An encrypted backup without its key is noise**
- DNS access, and domain accounts
- Certificates
- Contact details, kept somewhere that isn't down too

And the order: network, identity, databases, then services. Many first rehearsals stop because the password manager signs in through the system that's down.

## Fail over, and fail back

Write down who decides, and by what signs. Then list the exact steps. Going back later is a second migration: the old site needs all new data first. Practise that as well.

```quiz
Q: A bug has been corrupting records for 12 days. You keep 7 daily backups. What's the problem?
- Backups are too large
* Every backup you have already contains the damage
- Restores are slow
> Keep some older ones too. Slow corruption is found late.
Q: Why keep a backup in a separate account that can't be changed?
- It's cheaper
* Someone who takes over your main account could delete everything in it, backups included
- It restores faster
> The copy must survive the loss of your own administrator credentials.
```
