---
title: Coding agent
ask: Take a bug report, change the code, prove that it works, and open a pull request.
level: Advanced
kind: Agents
focus: Long tasks, sandboxes, saved progress
---
## What it must do

- Take a task from an issue or a chat, and work for minutes to hours
- Read a large repository, edit it, and run its tests
- End with a pull request that a person reviews
- Survive restarts, and be stoppable at any moment

It never merges its own work.

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Tasks | 10,000 a working day, 3 times that at peak | 1 a second |
| Model calls | 1 × 40 | 40 a second |
| Machines in use | 1 a second × 20 minutes each | 1,200 |
| Tokens for a 40-step task, untrimmed | Adds up every earlier step | About 860,000 |

Long tasks change everything. 1,200 private machines are open at once, and any deploy or crash lands in the middle of a thousand tasks.

## Interface and data

```http
POST /runs                 { "repo": "shop", "task": "Fix rounding on invoices" }
→ 202                      { "run": "r_77" }
POST /runs/r_77/message    { "text": "Leave the tax code alone" }
POST /runs/r_77/stop
```

- **run**: id, repository, commit it started from, status, budget left
- **event**: run, number, kind (model, tool, message), content
- **snapshot**: run, event number, address of the saved disk

Events are only ever added. The current state is what you get by reading them in order, as in [event sourcing](/learn/event-driven).

## The design

```sim coding-agent
Take the model down for a while. Runs pause and carry on, because each step was saved.
```

1. The app records the run and queues it.
2. A worker takes a **lease** on it, starts a sandbox and fetches the code.
3. The loop runs: search, read, edit, test. Each step is saved before the next.
4. Notes hold the plan and what's been learned, so the prompt stays small.
5. When the tests pass, a second agent with a fresh context reviews the change.
6. A pull request goes to a person.

The brain and the hands are separate. The loop runs on your servers, and commands run in the sandbox. If the sandbox dies, start another from the last snapshot. If the server dies, another picks up the events.

## The sandbox

The agent runs commands written by a model that has read text from strangers. So:

- One throwaway machine for each run, never shared
- No secrets inside. A proxy outside adds the key when code is fetched or pushed
- Network closed, except for a list of package sites
- Limits on time, processor, memory and disk

The proxy matters most. If a planted instruction prints every variable on the machine, there's nothing there worth reading.

## Finding the right code

You can't put a million lines in a prompt. Agents work as people do: list the folders, search for a name, open a file, follow it. Plain text search and a few good tools go a long way, and never go stale the way an index can. Add a search by meaning for huge repositories. Trim what tools return: the last 50 lines of a failed test say more than all 9,000.

## Knowing when it's done

Coding suits agents because success can be checked. Ask for proof: a test that fails before the change and passes after it. Watch for shortcuts, too. An agent told to "make the tests pass" may delete the test, so the reviewer looks at changes to tests first.

## Staying in budget

Each run has a limit on steps, money and time. At 80%, the agent is told to wrap up. At 100%, it saves the work to a branch and explains where it got to. Watch for circles: the same command with the same result three times means stop and ask.

## What breaks

- **A deploy restarts the workers.** Leases run out, and other workers continue from the last event.
- **Two workers think they own a run.** The lease carries a number that goes up each time, and [old numbers are refused](/learn/distributed-locks).
- **The code moved on.** Bring in the latest version before opening the request, and test again.
- **The tests are flaky.** Run a failure again before chasing it, and tell the reviewer.

## What we traded

A machine for every run is costly, and it sits idle while the model thinks. In return, no run can touch another. Pausing idle machines to disk wins back most of the cost, for a few seconds' delay on waking.
