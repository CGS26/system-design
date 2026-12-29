"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

export interface SearchItem { title: string; href: string; group: string; text: string }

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

/** Kept for the visit, so only the first search waits for the download. */
let index: Promise<SearchItem[]> | undefined;
const loadIndex = () => (index ??= fetch("/search.json").then((r) => {
  if (!r.ok) throw new Error(`Search index: ${r.status}`);
  return r.json() as Promise<SearchItem[]>;
}).catch((e) => { index = undefined; throw e; }));

export function Palette({ onClose }: { onClose: () => void }) {
  const [items, setItems] = useState<SearchItem[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    let live = true;
    loadIndex().then((i) => { if (live) { setItems(i); setState("ready"); } }, () => { if (live) setState("failed"); });
    return () => { live = false; };
  }, []);

  const found = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return items.filter((i) => i.group === "Go to");
    return items.map((i) => ({ i, s: score(i, words) })).filter((x) => x.s).sort((a, b) => b.s - a.s).slice(0, 12).map((x) => x.i);
  }, [q, items]);

  const move = (d: number) => {
    const next = Math.max(0, Math.min(found.length - 1, at + d));
    setAt(next);
    list.current?.children[next]?.scrollIntoView({ block: "nearest" });
  };
  const go = (href: string) => { onClose(); router.push(href); };

  return (
    <dialog ref={dialog} onClose={onClose} onClick={(e) => { if (e.target === dialog.current) onClose(); }} aria-label="Search"
      className="mx-auto mt-[12vh] w-[min(620px,calc(100vw-32px))] rounded-xl bg-raised p-0 text-ink shadow-2xl backdrop:bg-black/45">
      <input autoFocus role="combobox" aria-expanded aria-controls="palette-list" aria-activedescendant={found[at] ? `palette-${at}` : undefined}
        aria-label="Search lessons, labs and terms" placeholder="Search lessons, labs and terms" value={q}
        onChange={(e) => { setQ(e.target.value); setAt(0); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
          if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
          if (e.key === "Enter" && found[at]) go(found[at].href);
        }}
        className="h-15 w-full border-b border-line bg-transparent px-5 text-lg outline-none placeholder:text-mute" />
      <ul ref={list} id="palette-list" role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
        {found.map((i, n) => (
          <li key={i.href + i.title} id={`palette-${n}`} role="option" aria-selected={n === at} onMouseMove={() => at !== n && setAt(n)} onClick={() => go(i.href)}
            className={`flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-lg px-3 ${n === at ? "bg-inv text-inv-ink" : ""}`}>
            <span className="truncate font-medium">{i.title}</span>
            <span className={`shrink-0 text-sm ${n === at ? "opacity-70" : "text-mute"}`}>{i.group}</span>
          </li>
        ))}
      </ul>
      {!found.length && <p role="status" className="px-5 pb-6 text-mute">{
        state === "loading" ? "Loading…"
        : state === "failed" ? "Search couldn’t load. Check your connection, then close and reopen it."
        : `Nothing matches “${q}”. Try a broader word, such as cache or queue.`}</p>}
    </dialog>
  );
}
