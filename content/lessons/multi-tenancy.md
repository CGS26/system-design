---
title: Serving many customers from one system
summary: How business software keeps companies apart, stops one from slowing the rest, and grows with the largest.
---
If you sell software to companies, each one is a **tenant**. They share your system and must never notice each other.

## Three ways to separate data

| Model | How | Isolation | Cost each | Good for |
| --- | --- | --- | --- | --- |
| **Pool** | Same tables, a `tenant_id` column | By code | Lowest | Thousands of small customers |
| **Bridge** | One database, a schema each | Medium | Medium | Hundreds |
| **Silo** | A database or whole stack each | Strongest | Highest | Large or regulated customers |

Most companies start with a pool and offer silos to those who pay for it. Design so that a tenant can *move* from one to the other.

With schemas or databases, remember that each change has to be applied to all of them. At 5,000 tenants, a migration is a project in itself.

## Never leak

One forgotten `WHERE tenant_id = …` shows company A's data to company B. For business software there's no worse bug. Don't rely on remembering. Use layers:

1. **Take the tenant from the session**, never from something the user can edit.
2. **Make queries go through a layer** that always adds the filter.
3. **Have the database enforce it:**

```sql
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON invoices
  USING (tenant_id = current_setting('app.tenant')::bigint);
```

Now a query without a filter returns nothing from others. Set the value per *transaction*, because pooled connections are reused. And the app mustn't connect as the table's owner, which skips these policies by default.

4. **Test it**: sign in as A and try to fetch every kind of B's records.

The same applies outside the database: cache keys, search indexes, file paths, queue messages, logs and exports all need the tenant.

## Noisy neighbours

One customer imports 10 million rows and everybody's pages slow down.

- **Limits per tenant** on requests, jobs in progress, and rows per query.
- **Fair queues.** With one shared queue, a million jobs from A block B's single job. Keep a queue per tenant, or take turns between tenants.
- **Separate pools** for heavy work such as reports.
- **Shuffle sharding.** Give each tenant a random 2 of 8 workers. A tenant that breaks its workers fully affects only those with the *same pair*. There are 28 pairs, so few share both.

Measure use per tenant from the first day. Without it you can't find the noisy one, set prices, or know who's costing you money.

## Splitting as you grow

`tenant_id` is the natural [shard key](/learn/sharding): nearly every query has it, and customers rarely need each other's data. Keep a **directory** of tenant to shard, so you can place the giants by hand.

Many mature products use **cells**: complete copies of the system, each serving some tenants. A bad release or a broken database affects one cell. New versions go to a small cell first.

## Customising without madness

- **Settings and [feature flags](/learn/deployments)** per tenant, by plan.
- **Custom fields** in a JSON column.
- **Webhooks and an API**, so they can build what you won't.
- Never a separate code branch for one customer. After three, you're maintaining three products.

## What companies will ask for

| Request | Prepare by |
| --- | --- |
| Sign-in with their own system | Supporting [SAML or OIDC](/learn/identity) |
| Automatic adding and removing of staff | SCIM |
| Who did what | An audit log they can export |
| Data kept in one region | Cells in each region |
| Their own encryption key | A key per tenant |
| All our data back, or deleted | Export and deletion that covers every store |
| Restore only our data to yesterday | Planning this *before* you need it |

The last one is hard with a pool: your backup holds everyone. Practise restoring to a side database and copying out one tenant.

## Counting usage for billing

Record usage as events with unique IDs, add them up per hour, and keep the raw events so that a bill can be explained. Never bill from metrics or sampled data. Make the counting [idempotent](/learn/idempotency), because customers notice double charges much sooner than you do.

```quiz
Q: What most reliably prevents one tenant from seeing another's rows?
- Careful code review
* A rule in the database, plus tests that try it
- Long random IDs
> People forget filters. Row-level security applies to every query, including the one written in a hurry.
Q: One customer queues a million exports and everyone else's jobs wait. What fixes it?
- More workers
* Taking turns between customers
- Asking them to stop
> With a single line, extra workers mostly serve the same customer. Fair scheduling lets a small job through at once.
```
