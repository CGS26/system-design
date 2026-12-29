---
title: From commit to production
summary: CI/CD, infrastructure as code, GitOps, secrets and protecting your software supply chain.
---
[Deployments](/learn/deployments) covers how a new version replaces an old one. This lesson covers everything that happens before: how a change is built, checked, configured and trusted.

## CI and CD

**Continuous integration** means that everybody merges small changes into one main branch, at least daily, and each is built and tested automatically. **Continuous delivery** means that main is always ready to release. **Continuous deployment** goes one step further: every change that passes goes live by itself.

The opposite is a branch that lives for three weeks. Merging it is a project of its own.

```text
commit -> build once -> fast tests -> scan -> staging -> canary -> everyone
             |                                              |
          one artifact, never rebuilt                  back if errors rise
```

**Build once.** The exact file you tested is the file you release. If you build again for production, you're releasing something nobody tested.

Keep the main path under about ten minutes. When it's slower, people start other work, bundle changes together, and skip checks when it's urgent.

## Is it working?

Four measures from the DORA research describe a team's delivery:

| Measure | Strong teams |
| --- | --- |
| How often you deploy | Several times a day |
| Commit to production | Under a day |
| Releases that cause trouble | A small share |
| Time to recover | Under an hour |

Speed and safety rise together. Small changes are easier to check and easier to undo.

## Infrastructure as code

Clicking in a cloud console leaves no record and can't be repeated. **Infrastructure as code** describes what you want in files, and a tool such as Terraform makes it so.

1. You change a file and open a review.
2. The tool shows a **plan**: "add 2, change 1, destroy 0".
3. Someone reads it. *Destroy* on a database deserves a long look.
4. It's applied by the pipeline, not from a laptop.

The tool remembers what it created in a **state file**. Keep that in shared storage with a lock, since two people applying at once can do real damage. It may contain secrets, so protect it.

**Drift** is when someone changes things by hand and reality no longer matches the files. Check for it daily.

## Immutable servers

Old way: keep servers for years and update them in place. After a while no two are the same and nobody dares restart one. New way: never change a running server. Build a new image, start new servers, remove the old. This is **immutable infrastructure**, and going back is simply starting the previous image.

## GitOps

With **GitOps**, a Git repository describes what should be running, and a program inside the cluster keeps comparing and correcting. Argo CD and Flux do this for Kubernetes.

The benefits: history shows who changed what, undoing is a revert, and your build system never needs the keys to production, because the cluster *pulls* its changes.

## Configuration

The same artifact runs everywhere. Only configuration differs. Keep it out of the code, check it at startup, and stop with a clear message if something's missing.

Treat a configuration change as a release. Many famous outages came from a configuration file that went to every server at once, skipping the slow rollout that code gets.

## Secrets

- Never in the repository. If one gets in, deleting it isn't enough, because history keeps it. **Replace it.**
- Keep them in a secret manager, and fetch them when starting.
- Better still, have none. Let the cloud give each service a short-lived identity.
- Change them regularly and automatically. A secret nobody dares to change is a problem waiting.

## The software supply chain

You wrote perhaps 5% of what you ship. The rest is packages written by strangers, and attackers know it.

| Risk | Protection |
| --- | --- |
| A package turns malicious | Lock exact versions, wait some days before upgrading |
| A name that's nearly right | Review every new dependency |
| Known holes | Scan on each build and every night |
| Tampering with your build | Signed artifacts, checked before they run |
| "Do we use that library?" | A list of contents for each release, an **SBOM** |

The build system can reach production, so guard it like production. Give each job the least access it needs, and don't run code from outsiders with your secrets present.

## One repository or many

| | Monorepo | Many repositories |
| --- | --- | --- |
| Change across projects | One commit | Several, in the right order |
| Shared code | Always current | Versioned, and it falls behind |
| Tools | Must build only what changed | Ordinary tools are enough |
| Access control | Harder | Simple |

Both work. Small teams usually do better with one.

## Changing a database safely

Old and new code run side by side during a release. So first **expand**: add the new column. Then write to both, copy old rows, and switch reads. Only later **contract**: remove the old column. This **expand and contract** pattern makes every step reversible. [Deployments](/learn/deployments) works through an example.

> **Remember:** build once, describe everything in files, release small, and trust nothing you haven't checked.

```quiz
Q: An API key was committed an hour ago. What do you do first?
- Delete the file and commit again
* Replace the key, then clean up
- Make the repository private
> History and copies still hold it. Assume that it's known, so make it useless.
Q: Why release the same artifact you tested, and not rebuild it?
* A rebuild may pick up different packages or tools
- Building is expensive
- It saves disk space
> Two builds of the same code can differ. Test and release one thing.
```
