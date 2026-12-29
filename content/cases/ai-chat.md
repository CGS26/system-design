---
title: AI chat assistant
ask: Answer questions with a language model, word by word, for millions of people.
level: Advanced
kind: Productivity
focus: GPU queues, streaming, cost
---
## What it must do

- Start answering within a second
- Remember the conversation
- Use company documents and tools when needed
- Stay within a budget

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Messages | 5M users × 10 ÷ 86,400, × 3 for peak | 1,700 a second |
| Words being written at once | 1,700 × 10 seconds each | 17,000 answers |
| GPUs | 17,000 ÷ 100 answers on each | 170 |

An ordinary request holds a server for 50 ms. This one holds part of a GPU for ten seconds. Everything below follows from that.

## Interface and data

```http
POST /chats/c_81/messages   { "text": "Summarise my last invoice", "key": "m-55" }
→ text/event-stream
data: {"delta": "Your"}
data: {"delta": " May invoice"}
```

Sending words as they come is called streaming. The total time is the same, but reading starts at once.

## The design

```sim ai-chat
Take half the model's capacity away and see who waits.
```

1. The gateway checks who's asking and how much they've used.
2. The chat service loads the recent conversation.
3. If documents would help, it finds the closest passages.
4. A router picks a model, and words stream back.
5. The finished answer is saved.

## The conversation grows

A model remembers nothing. Each turn sends the whole conversation again, so the tenth message costs far more than the first. Keep the last few turns word for word, and replace older ones with a summary. Send a conversation back to the same GPU when you can, because it may still hold the earlier part in memory.

## Choosing a model

Most messages are easy. A **model router** sends simple ones to a small, cheap model and hard ones to a large one. Even a rough rule can cut the bill by more than half. Test it, because a router that misjudges makes people repeat themselves.

## Using tools

A **tool call** is the model asking your code to do something: "look up invoice 7". The model only asks. Your code checks that *this user* may see that invoice, runs it, and returns the result. Never let the model's text decide who may do what. Cap the number of steps, and ask the person before anything that spends money or can't be undone.

## Is it any good?

You can't check answers by eye forever. **Evals** are a fixed set of questions with a way to mark each answer, such as an exact match, a rule, or a second model as judge. Run them on every change to a prompt or model, as you would run tests. Add each real mistake to the set.

## What breaks

- **GPUs are full.** Queue briefly, showing a place in line. Then offer the small model. A timeout after 30 seconds of silence is the worst choice.
- **The person closes the tab.** Notice, and stop generating. Otherwise you pay for words nobody reads.
- **It invents things.** Ask for sources, link to them, and let "I don't know" be a good answer.
- **Text in a document gives it orders.** Treat everything fetched as data, and limit what tools can do.

## What we traded

Summaries lose details from early in a long chat. Without them, long chats would be slow and cost many times more.
