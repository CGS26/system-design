---
title: Coding contest site
ask: Run code written by strangers, mark it, and keep a live scoreboard.
level: Intermediate
kind: Productivity
focus: Sandboxing, bursts of jobs
---
## What it must do

- Accept a program and run it against hidden tests
- Say "correct", "wrong" or "too slow" within seconds
- Show a live ranking during contests

You're inviting strangers to run anything they like on your machines. That's normally called an attack.

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Contest | 20,000 people × 5 tries in 90 minutes | 19 a second |
| The last five minutes | About 10 times that | 190 a second |
| Machines at the peak | 190 × 4 seconds of running | 760 busy cores |

Traffic is tiny. The work behind each request isn't.

## Interface and data

```http
POST /submissions   { "problem": 12, "language": "python", "code": "..." }
→ 202 Accepted   { "id": "s_901" }
```

`202` means "received, not finished". The browser waits for the result on a live connection or asks every second.

## The design

```sim online-judge
Send a spike. Submissions queue up, and pages stay quick.
```

1. The API saves the submission and puts its ID in a queue.
2. A runner takes it, runs the tests in a sandbox and saves the verdict.
3. The verdict updates the scoreboard, kept in memory as a sorted set.

## The sandbox

A container alone isn't enough, because it shares the machine's kernel. Use layers:

- A small virtual machine or a restricted kernel for every run, thrown away afterwards
- No network at all
- Hard limits on time, memory, processes and disk
- No secrets on the machine. Assume someone will get out one day

Limits also decide the verdict. Measure CPU time, not time on the clock, or a busy neighbour makes good code fail.

## Being fair

The same code should always get the same answer. Run every contest submission on the same type of machine, with one job per core. When a result is close to the limit, run it again before saying "too slow".

## The rush at the end

You know when contests end, so start runners ten minutes before, not when the queue grows. Keep contest work in its own queue, ahead of practice. If you fall behind, run the few tests that catch most mistakes first, and the rest after.

The ranking counts when the code was *submitted*, not when it was marked. A slow queue then never costs anyone a place.

## What breaks

- **A runner dies halfway.** The message returns to the queue and runs again. Marking twice is harmless if it's saved under the submission's ID.
- **One program crashes every runner it meets.** After three tries, set it aside for a person to look at.
- **Copied answers.** Compare programs after the contest, by structure and not by names, so renaming variables doesn't help.

## What we traded

A fresh sandbox for each run adds a fraction of a second. Reusing them would be faster until the day it wasn't safe.
