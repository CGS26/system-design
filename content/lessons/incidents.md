---
title: Handling incidents
summary: What to do in the first ten minutes, who does what, and how to make sure it isn't wasted.
---
Everything fails eventually. How long it lasts, and whether it happens again, depends on habits you form beforehand.

## The first ten minutes

1. **Say it.** Open a channel and state what users see: "checkout fails for about 30%".
2. **Take a role.** Someone leads.
3. **Ask what changed.** Look at releases, settings, flags and traffic. This finds the cause of most incidents.
4. **Stop the harm first.** Roll back, switch off, move traffic. Understand it later.
5. **Tell people.** A status page beats a thousand support emails.

The instinct is to *understand* before acting. If a release went out ten minutes before the trouble began, roll it back now. If you're wrong, you've lost two minutes.

## Severity

Agree on it when calm:

| Level | Means | Response |
| --- | --- | --- |
| **1** | Most users can't do the main thing, or data at risk | Wake people. All hands |
| **2** | A major feature broken, or some users out | Wake whoever is on call |
| **3** | A small problem, with a way round it | Working hours |

If in doubt, choose the higher one. You can lower it.

## Roles

- **Leader**: decides and coordinates. *Doesn't fix.* If the leader is reading logs, nobody is leading.
- **Fixers**: investigate and act, and say what they're about to do *before* doing it.
- **Communicator**: updates customers and managers, so that nobody interrupts the fixers.
- **Scribe**: writes down times and events. Often a tool does it.

For a small one, one person holds several. Say so aloud.

## Ways to stop the harm

| Action | When |
| --- | --- |
| Roll back | Something was just released |
| Turn off a feature | It's the cause, or just heavy |
| Move traffic | One zone or region is bad |
| Shed load | Overload |
| Add capacity | The limit is clearly servers |
| Restart | A leak or a stuck process. Save a memory dump first |
| Block a caller | One client is the source |

Do **one thing at a time**, and watch the result. Three changes at once tell you nothing about which helped.

## Finding the cause

- Which users, regions and versions are affected, and which *aren't*? The difference is a strong clue.
- When exactly did it start? Line it up with changes.
- Follow one failing request through a [trace](/learn/observability).
- Form a theory, find a test that could prove it *wrong*, and run it.

Be careful with "it's always the database". It's usually the victim, not the culprit.

## Updating customers

Every 30 minutes or so, even if nothing is new: what's affected, what we're doing, when we'll say more. Don't guess causes or promise times. Host the status page somewhere that *doesn't share* your infrastructure.

## On call, without burning people out

- At least six people in the rotation, or two sites that follow the sun
- A first and a second person
- Every alert has **instructions** and needs action. Delete the rest
- No more than about two events a shift, or stop and fix the causes
- Pay or time off for it
- The people who build it are on call for it, so problems get fixed

A **runbook** should work for a tired person at 3 a.m.: what the alert means, how to check, exact commands, who to call. If the steps never vary, automate them.

## The review afterwards

This is often called a **postmortem**.

Within a few days, write down:

1. What happened, and what users experienced
2. A timeline
3. What contributed. There's never only one cause
4. What went well, and where you were lucky
5. **Actions**, each with an owner and a date

Keep it **blameless**. "Ben ran the wrong command" ends the conversation. "The command for test and production look the same, and nothing asks for confirmation" fixes something. If people are punished for mistakes, you'll stop hearing about them.

Prefer actions that make the mistake *impossible* or *harmless* over "be more careful". Three finished actions beat fifteen in a list.

## Getting better

Watch time to notice, time to stop the harm, and how often causes repeat. Share reviews widely. Reading other companies' is the cheapest experience available.

```quiz
Q: Errors began five minutes after a release. The cause isn't clear. What now?
- Read the code until you understand
* Roll back, then investigate
- Wait to see if it clears
> Rolling back is quick and safe. Users recover while you look for the reason.
Q: Which review action is best?
- Remind everyone to be careful
- Train the engineer involved
* Make the tool refuse to delete a production database without a second approval
> It changes the system, so it works even when people are tired or new.
```
