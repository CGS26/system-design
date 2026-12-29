---
title: Resolving conflicts
summary: When two people change the same thing apart from each other, someone has to put it back together.
---
If more than one copy accepts writes (several regions, phones that work offline, leaderless stores), two edits will sooner or later happen without knowing of each other. That's a **conflict**.

## Avoid it if you can

The best resolution is not to have one. Send all writes for one record to the same place: a home region per user, or one owner per document. Two writers to one record is a choice, and often an unnecessary one.

## Notice it

Compare [version vectors](/learn/time-and-order). If one version includes the other, it's simply newer. If neither does, they conflict. A plain timestamp can't tell you this. It always declares a winner and hides that there was a contest.

## Last write wins

Keep the one with the later time. It's simple, all copies agree, and **the other edit is lost without a word**. With clocks that differ, the "last" may not even be last.

Fine for a last-seen time or a cached copy. Wrong for anything a person typed.

Make it less harmful by working in *smaller pieces*. If Ana changes the phone number and Ben the address, merging field by field keeps both.

## Keep both and ask

Store both versions, called **siblings**, and let the application or a person decide. Git does this. Amazon's Dynamo paper described it for shopping carts: merge by keeping every item from both. A deleted item may come back, which they judged better than losing one.

It's honest, and a burden: every reader must be ready for several answers.

## CRDTs: data that merges itself

A **conflict-free replicated data type** is designed so that copies can be merged in any order, any number of times, and always end up the same.

**Counter.** Each machine counts only its own. The total is the sum. To merge, take the larger number for each machine:

```text
A sees {A: 5, B: 2}     B sees {A: 3, B: 4}
merged {A: 5, B: 4} = 9
```

To allow subtracting, keep two: one for added, one for removed.

**Set.** Give each addition a unique tag. Removing deletes only the tags you've *seen*. If Ana removes "milk" while Ben adds it again, Ben's new tag survives. So **add wins**.

**Single value.** Last write wins, or keep all concurrent values.

**Text.** Each character has a permanent ID and remembers its neighbour. See the [collaborative editor case](/cases/collaborative-editor).

| Kind | Sends | Needs |
| --- | --- | --- |
| State-based | The whole state, merged | Any delivery at all |
| Operation-based | Each change | Every change delivered, causes first |
| Delta | Only recent changes in state | A little bookkeeping |

**What they cost:** extra data for each element, and markers for deletions that are hard to clean up.

**What they can't do:** keep a rule across copies. "The balance never goes below zero" can't be guaranteed by merging, since each side may spend the last £10. For that you need coordination, or you can divide the allowance beforehand: £5 for each side.

```lab merge-conflicts
```

## Operational transformation

Instead of designing the data to merge, *adjust the operations*. If you insert at position 5 and someone deleted position 2 first, yours becomes position 4. Google Docs works this way. It needs a central server to set the order, and in return stays compact.

## Rules from the business

Sometimes the right answer is in the domain:

- **Two bookings for one room**: the first confirmed wins, the other gets an apology and an upgrade.
- **Stock counted twice**: take the lower number.
- **Status "shipped" and "cancelled" together**: shipped wins, because it's physically true.
- **Medical notes**: never merge automatically. Show both.

Ask the people who run the process. They've met this problem before computers did.

## Offline first

An app that works without a signal has every one of these problems. A workable plan:

1. Save changes on the device as *operations*, with IDs made there.
2. Show them at once.
3. Send them when connected, safe to repeat.
4. Have the server merge and return the result.
5. If something needed a human choice, say so gently.

The [file sync case](/cases/file-sync) does this by keeping a "conflicted copy".

```quiz
Q: Two regions each allow withdrawals while cut off. Can a CRDT counter stop the balance going below zero?
- Yes, that's what they're for
* No. Merging makes copies agree, but can't enforce a rule across them
- Only with more replicas
> Both sides may approve the last withdrawal. Split the limit beforehand, or refuse while disconnected.
Q: Last write wins on a whole customer record. Ana edits the phone while Ben edits the address. What happens?
- Both edits are kept
* One of the edits disappears
- An error is shown
> The later record replaces the whole earlier one. Merge each field separately to keep both.
```
