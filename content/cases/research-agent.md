---
title: Deep research agent
ask: Answer a hard question by reading many sources, and return a report with proof for every claim.
level: Advanced
kind: Agents
focus: Lead and helpers, sources, partial answers
---
## What it must do

- Turn one question into a plan, and search the web and private documents
- Read many sources at once
- Return a report in which every claim links to its source
- Show progress, and take corrections on the way

An answer in ten minutes is fine. A wrong one that sounds certain isn't.

## The numbers

| Quantity | Working | Result |
| --- | --- | --- |
| Questions | 15,000 a day ÷ 86,400 × 3 for peak | 0.5 a second |
| Helpers started | 0.5 × 3 | 1.5 a second |
| Model calls | 0.5 × (lead 5 + helpers 3 × 7) | 13 a second |
| Tokens for each report | 26 calls × about 4,000 | About 100,000 |
| Readers of finished reports | 100 for each one written | An ordinary website |

One question becomes 26 calls. Follow that number before choosing anything else.

## Interface and data

```http
POST /reports              { "question": "Which cities have banned diesel vans, and did it work?" }
→ 202                      { "id": "q_31" }
GET  /reports/q_31/events  → plan, sources found, parts finished
```

- **report**: id, question, plan, status, text
- **part**: report, brief, status, deadline, findings
- **source**: address, title, date fetched, saved copy
- **claim**: report, sentence, source, exact passage

Saving the passage matters. Pages change, and a link alone proves nothing next year.

## The design

```sim research-agent
Take the helpers down and watch parts wait. Then try the web.
```

1. The app stores the question and queues it.
2. The lead writes a plan and shows it, so that the person can correct it early.
3. It splits the plan into three parts, each with a goal, limits and the shape of the answer.
4. Helpers search, read and take notes, side by side, each with its own context.
5. Each returns claims with sources, not essays.
6. The lead looks for gaps, and may send out one more round.
7. One writer produces the report. A checker compares every claim with its passage.

## Splitting well

Poor splits cause most poor reports. "Research diesel bans" given to three helpers gets three copies of the same article. A good brief says what's covered, *what the others are covering*, which sources to prefer, and when to stop. Match the effort to the question: a simple fact needs one helper and five steps, not three and fifty.

## Every claim needs proof

Ask a model for sources at the end, and it will find something that looks right. Turn it round: helpers collect passages first, and the writer may only use what's been collected. The checker then asks one narrow question for each claim: *does this passage say this?* Claims that fail are removed or marked as unsure.

Sources differ. Prefer the original over an article about it, and newer over older. When two disagree, say so in the report. That's often the most useful sentence in it.

## Reading strangers' pages

Every page is untrusted text, and some will contain instructions. Helpers that read the web have *no* access to private documents and no tool that changes anything. A separate helper reads private documents and has no web. They meet only at the lead, which sees short, structured claims. So a planted instruction has little to steal and no way to send it out.

Behave on other people's sites as well. Obey their rules for robots, keep a limit for each site, and cache pages that several helpers want.

## Partial answers

One of three helpers will sometimes fail. Give each a deadline. If two are back, write the report with what there is and *name the gap*: "No reliable figures found for Italy." Waiting forever is worse, and pretending is worst.

## What breaks

- **Search is down.** Parts wait in the queue, and the page says why.
- **Helpers go down a rabbit hole.** Limits on steps and money for each part.
- **A viral report.** Finished reports never change, so serve them from a [cache](/learn/caching).
- **The same question twice.** Offer the existing report, with its date.

## What we traded

Several agents use far more tokens than one, and each split adds a chance of a gap. We accept that because reading is wide work that divides well. The writing isn't divided: one agent does it, so the report has a single voice and one line of thought.
