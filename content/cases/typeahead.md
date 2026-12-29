---
title: Search autocomplete
ask: Suggest useful completions with every keystroke, faster than people type.
level: Intermediate
kind: Search
focus: Precomputing, tries
---
## What it must do

- Return the ten best completions for a prefix
- Rank by popularity
- Pick up new trends within the hour

Under 100 ms in total, including the network, or suggestions appear after the next letter has been typed.

## The numbers

5 billion searches a day, with about 4 requests for each:

| Quantity | Working | Result |
| --- | --- | --- |
| Requests | 20B ÷ 86,400 × 2 | 460,000 a second at peak |
| Distinct phrases kept | | 100 million |
| Size | 100M × 30 bytes | 3 GB |

Enormous request volume, small data, and reads only. Everything points to working out the answers in advance.

## The design

```sim typeahead
This shows one region. Take the prefix cache down to see why it matters.
```

## Storing the answers

A **trie** is a tree of letters, so walking down `s → y → s` reaches everything starting with "sys". Searching the whole branch for the top ten would be slow for short prefixes, so **store the top ten at each node**. Then a lookup is just the walk.

Simpler still, flatten it into a key-value table:

```text
"sys"  → ["system design", "system of a down", …]
"syst" → ["system design", "system requirements", …]
```

It uses more space and needs one read. At this size, take it.

## Keeping it fresh

1. Send searches to a stream. A sample is enough.
2. Count phrases by hour, giving recent hours more weight.
3. Rebuild the table every hour, and load it beside the old one.
4. Switch over all at once. If something looks wrong, switch back.

For breaking news, keep a small second table of phrases that are rising quickly, updated each minute, and merge the two when answering.

## Save requests in the browser

- Wait about 100 ms after the last key before asking.
- Remember answers for prefixes already seen.
- Drop replies that arrive for an older prefix.
- Let the CDN cache short prefixes. There are only 26 single letters, and everyone types them.

These cut traffic by more than any server change.

## What breaks

- **Harmful suggestions.** Filter while building, plus a blocklist checked when answering, so something can be removed in seconds.
- **Uneven shards.** Far more words start with "s" than "x". Split by hash of the prefix instead of by letter.
- **Service down.** The search box still works without suggestions. Fail silently.

## What we traded

Suggestions can be up to an hour old, and in return each answer is a single lookup.
