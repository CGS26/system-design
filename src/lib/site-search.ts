export interface SearchItem { title: string; href: string; group: string; text: string }

export const wordsOf = (q: string) => q.toLowerCase().split(/\s+/).filter(Boolean);

function score(item: SearchItem, words: string[]) {
  const title = item.title.toLowerCase();
  const text = item.text.toLowerCase();
  let s = 0;
  for (const w of words) {
    if (title.startsWith(w)) s += 12;
    else if (title.includes(` ${w}`)) s += 8;
    else if (title.includes(w)) s += 5;
    else if (text.includes(w)) s += 1;
    else return 0;
  }
  return s;
}
/** Best matches first. */
export const rank = (items: SearchItem[], words: string[], most: number) =>
  items.map((i) => ({ i, s: score(i, words) })).filter((x) => x.s).sort((a, b) => b.s - a.s).slice(0, most).map((x) => x.i);

/** Kept for the visit, so only the first search waits for the download. */
let index: Promise<SearchItem[]> | undefined;
export const loadIndex = () => (index ??= fetch("/search.json").then((r) => {
  if (!r.ok) throw new Error(`Search index: ${r.status}`);
  return r.json() as Promise<SearchItem[]>;
}).catch((e) => { index = undefined; throw e; }));
