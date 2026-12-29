---
title: Context and memory
summary: Why long tasks get slower, dearer and worse, and how to keep only what the next step needs.
---
A model knows two things: what it learned in training, and what's in front of it now. The second is its **context**, and for an agent it grows with every step. Managing it is most of the work of making long tasks succeed.

## Every step sends everything

The model keeps nothing between calls. So step 20 sends the instructions, the tool list, and the results of the 19 steps before it. Suppose the fixed part is 2,000 tokens and each step adds 1,000:

| Steps in the task | Tokens in the last call | Tokens sent in all |
| --- | --- | --- |
| 5 | 6,000 | 20,000 |
| 10 | 11,000 | 65,000 |
| 20 | 21,000 | 230,000 |
| 40 | 41,000 | 860,000 |

Twice the steps cost almost *four* times as much. The total grows with the square of the length.

```lab agent-context
```

## More isn't better

Even when it all fits, a crowded context makes answers worse. The one line that matters is harder to find among fifty that don't. Old mistakes stay visible and get copied. Two versions of the same file sit side by side, and the model quotes the stale one. People call this **context rot**.

So treat the context like a small desk, not a warehouse. The question at each step is: *what does the model need to make this one decision?*

## Four ways to keep it small

1. **Write it down.** Give the agent a notes file or a small store. It records the plan, what's finished and what it found, and reads back only what it needs.
2. **Select.** Search for the few passages that matter, as in [retrieval](/learn/ai-systems). Return the first 20 rows, not all 4,000.
3. **Compress.** When the history passes a limit, replace the old part with a summary: goal, decisions, open questions, names of files touched. Keep the last few steps word for word.
4. **Separate.** Give a noisy job, such as reading 30 web pages, to a helper with its own empty context. Only its short answer comes back.

A summary loses things, and you don't choose which. Before compressing, have the agent write the important facts to its notes, where they'll survive.

## Kinds of memory

"Memory" gets used for several different things. They need different storage:

| Kind | Holds | Lives for | Kept in |
| --- | --- | --- | --- |
| Working | This step's context | One call | The prompt |
| Task state | Plan, progress, results | One task | A database |
| Facts | "Prefers window seats" | Months | A table, or search by meaning |
| Experience | "This API needs dates as text" | Months | Files or a store the agent can search |

**Task state is the one you can't skip.** If the server restarts at step 14, the state is what lets another one carry on from there. It belongs in a real database, not in the memory of the process.

## Long-term memory is a database problem

Remembering across tasks sounds like magic and behaves like any store of user data:

- **What gets in?** Saving everything fills it with noise. Save what was corrected, decided or repeated.
- **What wins?** She moved from Leeds to York. Both facts are stored. Keep dates, and replace instead of adding.
- **Who may see it?** One customer's facts must never appear in another's task. Filter by owner *in the query*, not in the prompt.
- **How is it deleted?** People have a [right to be forgotten](/learn/data-protection), and summaries made from their data count.
- **Who could have written it?** If an agent saves something from a web page, a planted instruction now returns in every future task. Record where each memory came from, and trust it accordingly.

## Make the start identical

Providers and your own servers can reuse the work done on a prompt that *begins* the same way as a recent one. For an agent this is a large saving, because each step repeats the last one and adds a little.

It only works while the beginning doesn't change by a single character. So:

- Put instructions and tools first, and the task after them.
- Add to the end. Don't edit the middle.
- Keep the clock out of the first line.

Compressing the history breaks the match once, so do it rarely and by a lot, rather than a little at every step.

## See the difference

This router design has a memory. Open it in the playground, look at the tokens on the agent, then delete the memory and look again at how busy the models get.

```sim agent-router
```

> **Remember:** each step pays for all the steps before it. Keep the plan and the facts outside the prompt, and bring in only what the next decision needs.

```quiz
Q: A task goes from 10 steps to 20 with nothing trimmed. Roughly what happens to the tokens used?
- They double
* They rise three to four times
- They stay the same
> Every step resends the history, so the total grows with the square of the length.
Q: The server running an agent restarts at step 14. What decides whether the work is lost?
- The size of the context window
- Which model it uses
* Whether progress was saved outside the process after each step
> Task state in a database lets another server continue from the last finished step.
Q: Your agent saves useful facts from web pages to long-term memory. What's the new risk?
* A planted instruction can return in every later task
- The memory becomes too fast
- The model forgets its training
> What's saved from untrusted places stays untrusted. Record the source and keep it apart from your own instructions.
```
