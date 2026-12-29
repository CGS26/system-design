---
title: Modelling data
summary: Tables, relationships and when to repeat yourself. The part of a design that outlives everything else.
---
Code gets rewritten. Data stays. An hour spent on the model saves months later.

## Start with things and how they relate

List the nouns, then ask how many of each go with one of the other.

| Relationship | Example | How to store it |
| --- | --- | --- |
| One to one | User and settings | Same table, or a shared key |
| One to many | User and orders | `orders.user_id` |
| Many to many | Students and courses | A third table: `enrolments(student_id, course_id)` |
| Tree | Comments with replies | `parent_id`, or a stored path |

The third table often turns out to be a real thing with its own facts, such as the enrolment date and grade.

## Normalising: each fact once

```text
orders: id | customer | customer_email  | product | price
        1  | Ana      | ana@old.example | Lamp    | 49
        2  | Ana      | ana@new.example | Chair   | 90
```

What's Ana's address? Storing it twice let the two disagree. **Normalising** gives each fact one home.

- **First normal form**: one value per cell. No comma-separated lists.
- **Second**: every column depends on the *whole* key.
- **Third**: columns depend on *nothing but* the key. The email depends on the customer, so it moves to `customers`.

A shorthand worth remembering: *the key, the whole key, and nothing but the key*.

## Denormalising: repeating on purpose

Joins cost time, so sometimes you store a copy or a ready-made total.

| Technique | Example | You must |
| --- | --- | --- |
| Copied column | `posts.author_name` | Update it when the name changes |
| Stored count | `posts.like_count` | Keep it in step, and recount now and then |
| Prebuilt table | Daily sales | Refresh it |
| Document | An order with its items inside | Rewrite the whole thing |

Normalise first. Denormalise when a measured query needs it, and write down who keeps the copy correct.

Some repetition isn't denormalising at all. `order_items.price` is a *different fact* from `products.price`: what was paid, as opposed to what it costs now.

## Keys

- A **natural** key means something: an email, an ISBN. It tends to change after all.
- A **surrogate** key means nothing: a number or a UUID. Prefer these, and put a `UNIQUE` constraint on the natural one.

Never use something a person can change as the primary key. IDs that count up reveal your order volume and invite guessing, so consider showing a [random or time-ordered one](/learn/time-and-order) outside.

## Let the database enforce the rules

```sql
CREATE TABLE bookings (
  id       uuid PRIMARY KEY,
  room_id  bigint NOT NULL REFERENCES rooms,
  guests   int NOT NULL CHECK (guests BETWEEN 1 AND 8),
  during   tstzrange NOT NULL,
  EXCLUDE USING gist (room_id WITH =, during WITH &&)  -- no overlapping bookings
);
```

That last line, in PostgreSQL (with the `btree_gist` extension), makes double booking *impossible*, whatever bugs your code has. Checks in code run where you remember them. Constraints always run.

## Common problems

**Status.** Use one column with named states, and decide which moves are allowed. Five yes/no columns such as `is_paid` and `is_shipped` allow 32 combinations, most of them nonsense.

**History.** Do you need to know what it *was*? Add rows with `valid_from` and `valid_to`, or keep an event table. Adding history later means that the past is already lost.

**Deleting.** A `deleted_at` column allows undo, and every query must remember to check it. Moving rows to an archive table avoids that. Personal data may have to be [truly erased](/learn/data-protection).

**Money.** Whole cents plus a currency. Never floating point: `0.1 + 0.2` isn't `0.3`.

**Flexible attributes.** Shoes have sizes and laptops have memory. A JSON column with an index is usually better than a table of `(item, name, value)` rows, which makes every question hard.

**Trees.** `parent_id` is simple to write. Reading a whole branch needs a recursive query. A stored path such as `/1/14/82` makes that quick, and moving a branch slow.

## Modelling for key-value stores

Without joins, you work the other way round:

1. List every query.
2. Choose a **partition key** (which machine) and a **sort key** (the order within it).
3. Store related things together, so one read gets them all.

```text
PK           SK                       data
USER#81      PROFILE                  { name: "Ana" }
USER#81      ORDER#2026-03-01#901     { total: 4900 }
USER#81      ORDER#2026-03-04#955     { total: 9000 }
```

"Ana and her latest orders" is one read. "All orders over £50 this week" isn't possible without another index. That's the trade: perfect for the questions you listed, and poor for the rest.

```quiz
Q: Should order_items store the product's price?
- No, that's duplicate data
* Yes, because it records what the customer paid at that time
- Only if products are deleted
> The current price and the price paid are different facts. The second must never change.
Q: You store like_count on each post for speed. What else do you need?
- Nothing
* A way to keep it in step, and a job that recounts and corrects it
- A second database
> Every stored total drifts sooner or later. Plan the repair.
```
