---
title: Building search
summary: From words to ranked results, how search engines spread the work, and how to keep them in step.
---
People forgive a slow report. They don't forgive a search box that can't find what they know is there.

## The inverted index

A database goes from document to words. Search needs the opposite.

```text
"red"   → 4, 9, 17
"shoe"  → 4, 12, 17, 20
"red shoe" → both lists → 4, 17
```

Each list is a **posting list**, sorted and compressed, with positions so that phrases can be matched. Combining two sorted lists is very quick, even with millions of entries.

## Preparing text

The same steps run on documents and on queries:

1. **Tokenise**: split into words. Harder in Chinese or Thai, which have no spaces.
2. **Lowercase** and remove accents, so "Café" finds "cafe".
3. **Stem**: "running" and "runs" become "run".
4. **Synonyms**: "sofa" also finds "couch".
5. Sometimes drop very common words.

Most "search is broken" reports come from here. If a product code such as `AB-12` is split into two tokens, nobody finds it. Index such fields as exact values.

## Ranking

Finding matches is easy. Ordering them is the product.

**TF-IDF**, the classic, says a word counts more if it's *frequent in this document* and *rare overall*. **BM25** improves on it: the tenth repeat adds little, and long documents don't win merely for being long. It's the default in most engines.

Then add what you know: the title matters more than the body, recent things matter more, and so do popular, in-stock or nearby ones. Large sites work in stages:

1. **Retrieve** a few thousand candidates cheaply.
2. **Rank** them with a better model.
3. **Adjust** for variety and business rules.

```lab text-search
```

## Meaning, not just words

"Warm coat for hiking" should find an insulated jacket. **Semantic search** compares [embeddings](/learn/nosql). It understands meaning, and is poor at exact names and codes. **Hybrid** search runs both and merges the lists, and usually beats either alone.

## Spreading it out

An index is split into **shards** *by document*. A query goes to all of them, each returns its top 10, and a coordinator merges.

- More shards let you hold more, and make each query touch more machines.
- **Replicas** of each shard add query capacity and survive failures.
- Aim for shards of 10 to 50 GB. Thousands of tiny ones waste memory.

Deep paging is expensive. For page 1,000, every shard must return its top 10,000. Limit it, or use a cursor.

## Near real time

New documents collect in memory and become searchable when a small **segment** is written, about once a second. Segments never change and are merged later, just like an [LSM tree](/learn/storage-engines). So a document may not appear in the second after you save it.

For big loads, refresh less often and add replicas afterwards.

## Keeping it in step

The database holds the truth. The index is a copy.

- **Don't** write to both from your code. One will fail.
- **Do** feed it from the [change log](/learn/event-streams) or an [outbox](/learn/distributed-transactions).
- Include a version number, so that late updates don't overwrite newer ones.
- Compare counts regularly.

You'll have to rebuild it whenever you change how text is prepared. Build a **new index alongside**, fill it, compare results, then point an alias at it.

## Autocomplete

Suggestions must appear in under 100 ms, on every keystroke. A **trie** stores words letter by letter, with the best few completions already saved at each step. See the [typeahead case](/cases/typeahead).

For spelling mistakes, look for words within one or two **edits**. Better still, learn from people who corrected themselves.

## Facets

"Brand: Acme (42), Zeno (17)" counts the matches for each value. It uses a column-like copy of the field. Counts over many shards may be approximate.

## Is it any good?

- **Precision**: how many results shown are relevant?
- **Recall**: how many relevant ones were shown?
- **NDCG**: are the best ones at the top?

In production, watch three things: searches with **no results**, searches with **no click**, and people who **search again at once**. Read the top hundred failed searches each week. Little else improves search as quickly.

## Do you need an engine?

Up to a few million documents, PostgreSQL's full-text search is often enough, and is always in step. Move when you need better ranking, typo tolerance, facets or scale.

## Forgiving mistakes

**Fuzzy search** also matches words that are nearly right. The usual measure is **edit distance**: how many letters must be added, removed or changed. "Recieve" is two changes from "receive". Allow one change for short words and two for longer ones, and rank exact matches first.

```quiz
Q: Users search for "AB-12" and get nothing, though it exists. What's the likeliest cause?
- The server is down
* The code was split or changed when the text was prepared
- Too few replicas
> "AB-12" may have become "ab" and "12". Index codes as exact values, too.
Q: How should the index be updated when a product changes?
- The app writes to the database and the index
* From the database's change stream, with a version number
- Rebuild it every night
> One write, one truth. The stream retries until the index has caught up.
```
