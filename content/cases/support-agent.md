---
title: Customer support agent
ask: Answer customers and fix their problems, including refunds, with people involved only where they're needed.
level: Advanced
kind: Agents
focus: Approvals, tool permissions, planted instructions
---
## What it must do

- Answer questions from help pages and the customer's own orders
- Fix common problems: change an address, resend a parcel, refund
- Hand over to a person, with everything it has learned so far
- Never show one customer another's data

Out of scope: phone calls, and selling.

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Conversations | 60,000 a day ÷ 86,400 × 3 for peak | 2 a second |
| Model calls | 2 × about 9 steps, checks included | 19 a second |
| Risky actions | 2 × 20% | 0.4 a second, or 1,440 an hour |
| People to approve them | 1,440 ÷ 180 an hour each | 8 at full stretch, 12 in comfort |

The surprise is the last row. The people cost more than the machines, so the design turns on *which* actions reach them.

## Interface and data

```http
POST /tickets            { "text": "My lamp arrived broken", "key": "k-18" }
→ 202 Accepted           { "id": "t_902", "status": "working" }
GET  /tickets/t_902/events   → step by step progress, as a stream
```

- **ticket**: id, customer, status, owner (agent or person)
- **step**: ticket, number, prompt version, tool, arguments, result
- **approval**: ticket, action, amount, decided by, decided at

The `step` table is both the memory and the audit record. If a server dies, another reads it and carries on.

## The design

```sim support-agent
Take approval down: risky tasks wait, and nothing bad gets through.
```

1. The desk stores the ticket, replies at once, and puts it in the inbox.
2. An agent takes it and loads the customer and matching help pages.
3. The guardrail checks the message and everything the agent reads.
4. It works in steps. The router gives easy ones to a small model.
5. The tool server runs each call *as this customer*.
6. Refunds over a limit wait for a person. The rest go through.
7. The answer is checked against the facts found, then sent.

## Who decides about money?

Let code decide, not the model. The refund tool knows the rules: only this customer's orders, not above what was paid, once for each item, under $50 without approval. The model can *ask* for anything. Even fully fooled, it can only do what the tool allows.

That's also what keeps the number of approvals down. Raising the limit from $20 to $50 might halve what people see. It's a business decision, so show the business both numbers.

## Text that gives orders

Customers write whatever they like, and so do sellers in product descriptions. Treat it all as data:

- Tools check permissions using the signed-in customer, never a name found in the text.
- The agent has no tool for reading another customer's record. What it can't call, it can't be talked into.
- Links and pictures in replies may point only to your own site, so nothing leaks out in an address.

## Handing over

A good hand-over is the feature people remember. The person gets a three-line summary, what was tried, and the suggested next step, in the tool they already use. The customer never has to repeat themselves. Hand over when the agent is unsure twice, when the customer asks, at the step limit, and always for anything legal or about safety.

## Is it working?

Don't aim for "tickets closed without a person". An agent can improve that by being hard to escape. Measure **problems solved**: the customer didn't come back about it within a week. Mark a daily sample by hand, and read the ones where the customer asked for a person.

## What breaks

- **Model down.** The router uses the other one. If both are down, tickets wait in the inbox and the page says so.
- **Order system slow.** The tool gives up after a few seconds, and the agent tells the customer, without inventing a delivery date.
- **Approvals pile up.** Tasks wait safely. Alarm on the oldest one, not the average.
- **A bad prompt is released.** Stop switch, roll back, then use the step table to find every action it took.

## What we traded

Approvals make some customers wait minutes for a refund. In return, one clever message can't empty the till. As the record improves, raise the limit.
