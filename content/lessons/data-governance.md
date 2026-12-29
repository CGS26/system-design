---
title: Data people can trust
summary: Quality checks, contracts, catalogues, lineage and data mesh. What to do when two reports disagree.
---
Finance says 10,412 orders. Marketing says 10,980. Both queries run without errors. Moving data is the easy part. Making people believe it is the hard one.

## Ways data goes wrong

| Problem | Example |
| --- | --- |
| Late | Yesterday's sales are missing this morning |
| Incomplete | One region's file never came |
| Duplicated | A retried job loaded a day twice |
| Changed shape | `amount` went from dollars to cents |
| Changed meaning | "Active user" now includes trials |

The first three can be measured. The last two are worse, because everything still *looks* fine.

## Test data the way you test code

Run checks in the pipeline, between loading and publishing:

- **Fresh**: the newest row is less than two hours old
- **Volume**: today's count is within 30% of the usual for this weekday
- **Unique**: no order ID appears twice
- **Valid**: no missing customer, no negative price
- **Consistent**: totals match the source

When a check fails, **stop and keep the old table**. Yesterday's correct numbers are better than today's wrong ones. This is write, audit, publish: build the new version to one side, test it, then switch.

Bad rows go to a side table with the reason, so that one broken record doesn't stop a million good ones.

## Data contracts

Pipelines often read another team's database directly. That team renames a column, unaware that anyone cares, and six reports break.

A **data contract** makes the promise explicit:

```json
{ "dataset": "orders.placed", "owner": "checkout team",
  "fields": { "order_id": "string, unique", "amount_cents": "integer, 0 or more" },
  "fresh_within": "15 minutes", "changes": "additions only, 30 days' notice to remove" }
```

Check it in the *producer's* build. The person who renames the column then sees the failure before release, which is the only moment when it's cheap.

## One meaning for each number

Why did the two totals differ? Marketing counted cancelled orders. Neither was wrong. They answered different questions using one word.

Define each important measure once, in code, in a shared **metrics layer** (also called a semantic layer), and let every dashboard use it. Then argue about the definition in one place.

## Finding it: the catalogue

A **data catalogue** lists what exists, what it means, who owns it, and how fresh it is. Fill it automatically from the systems themselves, since hand-written ones are out of date within a month. Show how often each table is used. The popular one is probably the right one.

## Where did this come from?

**Lineage** maps how each table is built from others. It answers two urgent questions.

- *Upstream*: this number looks odd, so which source changed?
- *Downstream*: I must change this column, so what will break?

Most tools read it from your queries. It's also how you find every copy of a person's data when they ask you to delete it.

## Repair without fear

Every job should give the same result when run again. Replace a whole day's partition rather than adding rows to it. Then a repair is simple: fix the code and run those days again. This is called a **backfill**.

Keep the raw data as it arrived. When a calculation turns out to have been wrong since March, you can redo it.

Table formats such as Iceberg and Delta Lake keep old versions, so you can ask what a table looked like last Tuesday. That's **time travel**, and it settles many arguments.

## Who may see what

- Label columns that hold personal data, and hide or mask them by default.
- Give access to roles, not individuals, and let it expire.
- Apply rules to rows too, so a manager sees only their own region.
- Record who looked at what.
- Delete on schedule. Data that you no longer hold can't leak.

## Sending insight back

Dashboards inform people. **Reverse ETL** copies results from the warehouse into the tools where work happens, such as a customer's score into the sales system. A **customer data platform** does the same for profiles built from many sources. Remember that you're now depending on the warehouse for daily operations, so it needs the same care as production.

## Who owns it: central team or mesh

With one **central team**, standards are easy, and everyone waits in line for them. In a **data mesh**, each business area publishes its own data as a product, with an owner, documentation and promises. A small platform team supplies the tools.

A mesh suits large companies whose central team has become a bottleneck. For fifty people it's mostly extra meetings. The useful idea works at any size: *whoever produces the data is responsible for its quality.*

> **Remember:** test data before you publish it, define each number once, and make the producer keep the promise.

```quiz
Q: Tonight's load fails its volume check: 60% fewer rows than usual. What should happen?
- Publish it, since some data is better than none
* Keep yesterday's table and alert the owner
- Delete the table
> People act on published numbers. Old and correct beats new and wrong.
Q: Where is the best place to check a data contract?
* In the producer's build, before the change ships
- In the dashboard
- In a monthly review
> There, the person making the change sees the problem while it's still cheap to fix.
```
