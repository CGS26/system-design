---
title: Small online shop
ask: Sell a few hundred products, take payment safely, and never sell what you don't have.
level: Beginner
kind: Commerce
focus: Transactions, stock
---
## Words to know

- **Transaction**: several changes that all happen or none do.
- **Webhook**: a message another company sends to your server when something happens.

## What it must do

- Browse products
- Fill a basket and pay
- Keep stock correct

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Page requests | 20,000 visitors × 20 a day | 5 a second |
| During a sale | 10 times more | 50 a second |
| Orders | | 200 a day |

Small numbers. Being *right* matters much more than being fast.

## Interface and data

- `products(id, name, price_cents, stock)`
- `orders(id, customer, status, total_cents)`
- `order_items(order_id, product_id, quantity, price_cents)`

Notice that `price_cents` is copied into the order. Prices change, and an old order must still show what the customer actually paid.

## The design

```sim small-shop
Take the main database down. The standby takes over and orders continue.
```

Product pages come from the cache. Stock and prices **at checkout** are always read from the database.

## Selling the last one

Two people buy the last lamp in the same second. If both check the stock, both see 1, and both succeed. Let the database decide:

```sql
BEGIN;
UPDATE products SET stock = stock - 1 WHERE id = 12 AND stock >= 1;
-- if no row changed: ROLLBACK and say "sold out"
INSERT INTO orders (id, customer, status, total_cents) VALUES (901, 7, 'waiting', 4900);
COMMIT;
```

The check and the change are a single step, so nobody can slip in between.

## Taking payment

Don't handle card numbers. Send the customer to a payment provider's own page.

1. Create the order as `waiting` and set the stock aside.
2. Send the customer to pay.
3. The provider sends a **webhook**: "order 901 is paid".
4. Check its signature, then mark the order `paid`.

Don't rely on the customer returning to your "thank you" page. People close tabs. The webhook is the reliable signal, and it may arrive twice, so ignore it if the order is already paid.

If nothing arrives within 30 minutes, cancel the order and put the stock back.

## What breaks

- **The email service is down.** The order is still saved. Send the receipt later.
- **The payment arrives after you cancelled.** Refund it, or reopen the order if there's still stock.

## What we traded

We keep one simple database and accept that it limits how big we can get. At 200 orders a day, that limit is years away.

```quiz
Q: A customer paid but closed the browser before returning. How do you know?
- You can't, so they must email you
* The payment provider's webhook tells your server
- Check the basket
> The webhook goes from their server to yours, so it doesn't depend on the customer's browser.
```
