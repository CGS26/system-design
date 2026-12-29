"use client";
import Link from "next/link";
import { useDeferredValue, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "./playground/icons";
import { Sums } from "./sums";
import { useSectionAt } from "./toc";
import { CHEAT_GROUPS, type CheatGroup } from "@/lib/cheats";
import { SUMS } from "@/lib/sums";
import { loadIndex, rank, wordsOf, type SearchItem } from "@/lib/site-search";
import { EMPTY, useStored } from "@/lib/store";

export interface RowView { id: string; cells: string[]; href: string; to: string; scale?: number }
export interface SheetView { id: string; title: string; group: CheatGroup; note: string; head: string[]; rows: RowView[] }

const TRY = ["p99", "hot shard", "99.9%", "retry", "celebrities"];
const has = (text: string, words: string[]) => { const t = text.toLowerCase(); return words.every((w) => t.includes(w)); };

function Marked({ text, words }: { text: string; words: string[] }): ReactNode {
  if (!words.length) return text;
  const any = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return text.split(any).map((t, i) => (i % 2 ? <mark key={i}>{t}</mark> : t));
}

const toMarkdown = (s: SheetView) => {
  const line = (c: string[]) => `| ${c.map((x) => x.replaceAll("|", "\\|")).join(" | ")} |`;
  return [`## ${s.title}`, "", line(s.head), line(s.head.map(() => "---")), ...s.rows.map((r) => line(r.cells))].join("\n");
};

export function CheatSheet({ sheets, count }: { sheets: SheetView[]; count: number }) {
  const [q, setQ] = useState("");
  const words = wordsOf(useDeferredValue(q));
  const [pins, setPins] = useStored<string[]>("pins", EMPTY);
  const [mine, setMine] = useState(false);
  const [quiz, setQuiz] = useState(false);
  const [shown, setShown] = useState<string[]>([]);
  const [said, setSaid] = useState({ id: "", text: "" });
  const box = useRef<HTMLInputElement>(null);

  // Pins from an older version of the sheet may name rows that have gone.
  const pinned = pins.filter((p) => sheets.some((s) => s.rows.some((r) => r.id === p)));
  const only = mine && pinned.length > 0;
  const found = sheets.map((s) => ({ ...s, rows: s.rows.filter((r) => (!only || pins.includes(r.id)) && has(`${s.title} ${r.cells.join(" ")}`, words)) })).filter((s) => s.rows.length);
  const sums = only ? [] : SUMS.filter((s) => has(`working sums formula ${s.title} ${s.text}`, words)).map((s) => s.id);
  const hits = found.reduce((n, s) => n + s.rows.length, 0) + sums.length;
  const index = [...(sums.length ? [{ id: "sums", title: "Working sums", group: "Numbers" as CheatGroup, n: sums.length }] : []), ...found.map((s) => ({ id: s.id, title: s.title, group: s.group, n: s.rows.length }))];
  const at = useSectionAt(index.map((i) => i.id).join(" "));

  // The rest of the site is searched too, once somebody starts typing.
  const [site, setSite] = useState<SearchItem[]>([]);
  const typing = q.trim().length > 1;
  useEffect(() => {
    if (!typing || site.length) return;
    let live = true;
    loadIndex().then((i) => { if (live) setSite(i.filter((x) => !x.href.startsWith("/cheatsheet"))); }, () => { /* the sheet still works without it */ });
    return () => { live = false; };
  }, [typing, site.length]);
  const elsewhere = typing && words.length ? rank(site, words, 6) : [];

  const search = (text: string) => { setQ(text); setMine(false); box.current?.focus(); };
  const pin = (id: string) => {
    setPins((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
    if (pinned.length === 1 && pins.includes(id)) setMine(false);
  };
  const copy = async (s: SheetView) => {
    let text = "Copied as Markdown";
    try { await navigator.clipboard.writeText(toMarkdown(s)); } catch { text = "Your browser blocked copying"; }
    setSaid({ id: s.id, text });
    setTimeout(() => setSaid((x) => (x.id === s.id ? { id: "", text: "" } : x)), 2_500);
  };

  const tools = (
    <>
      <button className="btn btn-soft btn-sm" aria-pressed={only} disabled={!pinned.length} title={pinned.length ? undefined : "Pin a row first"} onClick={() => { setMine(!only); setQ(""); window.scrollTo({ top: 0 }); }}><Icon name="pin" size={16} fill={only} />{only ? "Show everything" : <>My sheet<span className="num text-mute">{pinned.length}</span></>}</button>
      <button className="btn btn-soft btn-sm" aria-pressed={quiz} onClick={() => { setQuiz((x) => !x); setShown([]); }}><Icon name="eye" size={16} />{quiz ? "Show answers" : "Test yourself"}</button>
      <button className="btn btn-soft btn-sm" onClick={() => window.print()}><Icon name="print" size={16} />Print</button>
    </>
  );

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5 pb-6 pt-10 sm:pt-14">
        <div>
          <h1 className="text-[clamp(34px,4.600vw,54px)] leading-none tracking-[-0.03em]">{only ? "My sheet" : "Cheat sheet"}</h1>
          <p className="mt-3 max-w-[56ch] text-lg text-mute">{only ? "The rows you pinned. Print them, or take them into an interview." : `${count} answers for the middle of a design, an outage or an interview. Pin the ones you need.`}</p>
        </div>
        <div className="no-print flex flex-wrap gap-2">{tools}</div>
      </div>

      <div className="no-print sticky top-[61px] z-20 bg-bg py-3">
        <div className="flex items-center gap-3">
          <label className="relative min-w-0 grow">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-mute"><Icon name="search" /></span>
            <span className="sr-only">Search the cheat sheet</span>
            <input ref={box} type="search" className="field !min-h-12 !pl-12 text-[17px]" placeholder="What do you need to know?" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") setQ(""); }} />
          </label>
          <select aria-label="Jump to a sheet" className="field !min-h-12 !w-32 shrink-0 lg:!hidden" value="" onChange={(e) => document.getElementById(e.target.value)?.scrollIntoView()}>
            <option value="">Jump to</option>
            {CHEAT_GROUPS.map((g) => { const list = index.filter((i) => i.group === g); return list.length > 0 && <optgroup key={g} label={g}>{list.map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}</optgroup>; })}
          </select>
        </div>
      </div>

      <div className="no-print flex min-h-11 flex-wrap items-center gap-x-4 pt-2 text-[15px] text-mute">
        {words.length ? <p role="status" className="num">{hits === 1 ? "1 answer" : `${hits} answers`} <button className="link ml-2" onClick={() => search("")}>Clear</button></p>
          : <>Try {TRY.map((t) => <button key={t} className="link min-h-9 text-ink" onClick={() => search(t)}>{t}</button>)}</>}
      </div>

      <div className="mt-6 gap-x-14 lg:grid lg:grid-cols-[196px_minmax(0,1fr)] print:!block">
        <nav aria-label="Sheets" className="no-print sticky top-[148px] hidden max-h-[calc(100dvh-160px)] self-start overflow-y-auto pb-6 lg:block">
          {CHEAT_GROUPS.map((g) => {
            const list = index.filter((i) => i.group === g);
            return list.length > 0 && (
              <div key={g} className="mb-5">
                <p className="mb-1 text-sm font-semibold">{g}</p>
                <ul>{list.map((i) => <li key={i.id}><a href={`#${i.id}`} aria-current={at === i.id ? "location" : undefined} className={`flex min-h-8 items-center justify-between gap-3 text-[15px] leading-snug ${at === i.id ? "font-semibold" : "text-mute hover:text-ink"}`}>{i.title}{(words.length > 0 || only) && <span className="num text-sm font-normal text-mute">{i.n}</span>}</a></li>)}</ul>
              </div>
            );
          })}
        </nav>

        <div className="min-w-0 space-y-14 print:space-y-6">
          {!hits && <p className="py-6 text-lg">Nothing on the sheet matches “{q.trim()}”. {elsewhere.length ? "The site has more, below." : "Try one plain word, such as cache or queue."}</p>}

          {sums.length > 0 && (
            <section id="sums" className="scroll-mt-20">
              <h2 className="text-[27px]">Working sums</h2>
              <p className="mb-4 mt-1 max-w-[65ch] text-mute">Click any number and change it. Write 10M, 1.5 KB or 99.9%, the way you’d say it.</p>
              <Sums ids={sums} />
            </section>
          )}

          {found.map((s) => (
            <section key={s.id} id={s.id} className="scroll-mt-20">
              <div className="flex items-start justify-between gap-6">
                <div><h2 className="text-[27px]">{s.title}</h2><p className="mb-4 mt-1 max-w-[65ch] text-mute">{s.note}</p></div>
                <button className="btn btn-quiet btn-sm no-print shrink-0 text-mute" aria-label={`Copy ${s.title} as Markdown`} title="Copy as Markdown" onClick={() => copy(s)}><Icon name="copy" size={16} /><span role="status" className="max-sm:sr-only">{said.id === s.id ? said.text : "Copy"}</span></button>
              </div>
              <table role="table" className="sheet num">
                <thead><tr>
                  {s.head.map((h, i) => <th key={h} scope="col" style={i ? undefined : { width: s.head.length > 3 ? "24%" : "27%" }}>{h}</th>)}
                  <th scope="col" className="no-print" style={{ width: "17%" }}>Read more</th><th scope="col" className="act no-print"><span className="sr-only">Pin</span></th>
                </tr></thead>
                <tbody role="rowgroup">
                  {s.rows.map((r) => {
                    const hide = quiz && !shown.includes(r.id), kept = pins.includes(r.id);
                    return (
                      <tr key={r.id} role="row" onClick={hide ? () => setShown((l) => [...l, r.id]) : undefined} className={hide ? "cursor-pointer" : ""}>
                        <th scope="row" role="rowheader"><Marked text={r.cells[0]} words={words} />{r.scale !== undefined && <Bar value={r.scale} hide={hide} />}</th>
                        {r.cells.slice(1).map((c, i) => <td key={i} role="cell" data-head={s.head[i + 1]}><span>{hide ? <span aria-hidden className="covered">{c}</span> : <Marked text={c} words={words} />}</span></td>)}
                        <td role="cell" className="no-print max-md:!mt-2">{hide ? <button className="link min-h-6 text-ink" aria-label={`Show the answer for ${r.cells[0]}`}>Show</button> : <Link href={r.href} className="text-mute underline decoration-line underline-offset-3 hover:text-ink hover:decoration-current">{r.to}</Link>}</td>
                        <td role="cell" className="act no-print"><button aria-pressed={kept} aria-label={`Pin ${r.cells[0]}`} title={kept ? "Unpin" : "Pin to my sheet"} onClick={(e) => { e.stopPropagation(); pin(r.id); }} className={`grid size-11 place-items-center rounded-lg hover:text-ink ${kept ? "text-ink" : "text-mute opacity-60 hover:opacity-100"}`}><Icon name="pin" size={16} fill={kept} /></button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          ))}
          {elsewhere.length > 0 && (
            <section aria-label="Elsewhere on the site" className="no-print rounded-xl bg-panel px-5 py-4">
              <h2 className="text-base tracking-normal">Also on the site</h2>
              <ul className="mt-1 grid gap-x-10 sm:grid-cols-2">
                {elsewhere.map((i) => <li key={i.href + i.title}><Link href={i.href} className="flex min-h-10 items-center justify-between gap-4 text-[15px] hover:underline"><span className="truncate">{i.title}</span><span className="shrink-0 text-sm text-mute">{i.group}</span></Link></li>)}
              </ul>
            </section>
          )}
        </div>
      </div>
    </>
  );
}

/** A log scale: each gridline is ten times the one before. */
function Bar({ value, hide }: { value: number; hide: boolean }) {
  const decades = 9;
  return (
    <span aria-hidden className="mt-2 block h-1.5" style={{ background: `repeating-linear-gradient(90deg, var(--line) 0 1px, transparent 1px ${100 / decades}%)` }}>
      {!hide && <span className="block h-full rounded-r-sm" style={{ width: `${Math.max(1.5, (Math.log10(value) / decades) * 100)}%`, background: value >= 5_000_000 ? "var(--load)" : "var(--ink)" }} />}
    </span>
  );
}
