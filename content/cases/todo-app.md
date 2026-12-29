---
title: To-do list app
ask: Let people sign in and keep a private list that works on their phone and laptop.
level: Beginner
kind: Productivity
focus: Accounts, basic data
---
## Words to know

- **API**: the set of requests your app understands.
- **Table**: rows and columns in a database, like a spreadsheet.
- **Index**: a sorted shortcut that helps the database find rows quickly.

## What it must do

- Sign up and sign in
- Add, edit, finish and delete tasks
- Show the same list on every device

Nobody may ever see another person's list.

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Requests | 50,000 users × 40 a day ÷ 86,400 × 3 for peak | 70 a second |
| Storage | 50,000 × 500 tasks × 200 bytes | 5 GB |

One app server and one database are plenty.

## Interface and data

```http
GET    /tasks
POST   /tasks       { "title": "Buy milk" }
PATCH  /tasks/81    { "done": true }
DELETE /tasks/81
```

```sql
CREATE TABLE users (id bigint PRIMARY KEY, email text UNIQUE, password_hash text);
CREATE TABLE tasks (
  id bigint PRIMARY KEY, user_id bigint REFERENCES users,
  title text, done boolean DEFAULT false, updated_at timestamptz
);
CREATE INDEX ON tasks (user_id);
```

The index matters. Without it, showing one person's list means reading everybody's tasks.

## The design

```sim todo-app
Push the traffic up. How far does one server get you?
```

This is called **three-tier**: the app people see, the server with your rules, and the database. Most software in the world looks like this.

## Keeping lists private

When someone signs in, the server gives the browser a random session ID in a cookie. Each later request brings it back, so the server knows who's asking.

Then check ownership **every time**:

```sql
UPDATE tasks SET done = true WHERE id = 81 AND user_id = 7;
```

Without `AND user_id = 7`, anyone could finish task 81 by guessing its number. That's one of the commonest security holes there is.

Never store passwords themselves. Store a slow hash made with Argon2 or bcrypt, so a stolen database doesn't reveal them.

## Two devices, one list

Your phone was offline and you edited a task on both devices. Which wins? The simplest rule is **last change wins**, using a time set by the server. For a to-do list that's fine. For a shared document it wouldn't be.

## What breaks

- **The server restarts.** The app is down for a few seconds. Add a second server when that starts to matter.
- **The database is lost.** This is the serious one. Back up daily, and practise restoring.

## What we traded

One server means short outages, in exchange for something you can build in a weekend and understand completely.

```quiz
Q: The app is slow only for the task list page, and gets worse as you gain users. What's the likely cause?
* No index on user_id
- Too few servers
- The browser
> Without an index, each view scans the whole table, which grows with every user.
```
