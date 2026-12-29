"use client";
import { useRef, useState } from "react";
import { CHALLENGES, groupOf, type Group } from "@/lib/sim/challenges";
import { CONCEPTS } from "@/lib/sim/concepts";
import { NO_DESIGNS, renameSaved, type Saved } from "@/lib/saved";
import { useStored } from "@/lib/store";
import { PRESETS } from "@/lib/sim/presets";

type Tab = "Challenges" | "Real systems" | "AI agents" | "Concepts" | "Examples" | "Yours";
const TABS: Tab[] = ["Challenges", "Real systems", "AI agents", "Concepts", "Examples", "Yours"];
const ABOUT: Record<Tab, string> = {
  Challenges: "A broken system, a budget and a pass mark.",
  "Real systems": "Several problems at once, tested on their worst days.",
  "AI agents": "Up, fast and wrong. Marked on whether the work is right and safe.",
  Concepts: "One idea each, wired up and ready to break.",
  Examples: "The systems from the lessons and case studies.",
  Yours: "Designs you’ve saved in this browser.",
};

/** Everything that can be opened on the canvas. Plain links, so loading one resets undo and the clock. */
export function Library({ solved, current }: { solved: string[]; current?: string }) {
  const box = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<Tab>("Challenges");
  const problems = (set: Group) => CHALLENGES.filter((c) => groupOf(c) === set).map((c) => ({ href: `/playground?challenge=${c.id}`, title: c.title, about: c.brief, tag: solved.includes(c.id) ? "Solved" : c.level }));
  const rows = {
    Challenges: problems("core"),
    "Real systems": problems("real"),
    "AI agents": problems("agents"),
    Concepts: Object.entries(CONCEPTS).map(([id, c]) => ({ href: `/playground?preset=${id}`, title: c.title, about: c.about, tag: "" })),
    Examples: Object.entries(PRESETS).filter(([id]) => !Object.hasOwn(CONCEPTS, id)).map(([id, p]) => ({ href: `/playground?preset=${id}`, title: p.title, about: "", tag: `${p.graph.nodes.length} parts` })),
    Yours: [],
  }[tab];
  return (
    <>
      <button id="open-design" className="btn btn-main btn-sm" onClick={() => box.current?.showModal()}>Open</button>
      <dialog ref={box} aria-label="Open a design" onClick={(e) => { if (e.target === box.current) box.current.close(); }}
        className="m-auto h-[min(720px,88dvh)] w-[min(860px,94vw)] rounded-2xl bg-panel p-0 text-ink shadow-2xl backdrop:bg-black/50">
        <div className="flex h-full flex-col">
          <div className="border-b border-line p-5 sm:px-7">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-2xl">Open a design</h2>
              <button className="btn btn-soft btn-sm" onClick={() => box.current?.close()}>Close</button>
            </div>
            <div className="mt-4 flex flex-wrap gap-1 rounded-lg bg-sunk p-1">
              {TABS.map((t) => <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)} className={`min-h-9 grow rounded-md px-2 text-[15px] ${t === tab ? "bg-raised font-semibold" : "text-mute hover:text-ink"}`}>{t}</button>)}
            </div>
            <p className="mt-3 text-[15px] text-mute">{ABOUT[tab]}</p>
          </div>
          {tab === "Yours" ? <Yours current={current} /> : <ul className={`min-h-0 grow overflow-y-auto px-5 pb-5 sm:px-7 ${tab === "Examples" ? "sm:grid sm:grid-cols-2 sm:gap-x-8 sm:content-start" : ""}`}>
            {rows.map((r) => (
              <li key={r.href} className="border-b border-line">
                <a href={r.href} className="block py-3.5 hover:bg-raised">
                  <span className="flex items-baseline justify-between gap-4"><span className="font-semibold">{r.title}</span><span className={`num shrink-0 text-sm ${r.tag === "Solved" ? "font-medium text-good" : "text-mute"}`}>{r.tag}</span></span>
                  {r.about && <span className="mt-0.5 block text-[15px] text-mute">{r.about}</span>}
                </a>
              </li>
            ))}
          </ul>}
        </div>
      </dialog>
    </>
  );
}

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function Yours({ current }: { current?: string }) {
  const [list, setList] = useStored("designs", NO_DESIGNS);
  const [editing, setEditing] = useState("");
  const [text, setText] = useState("");
  const [gone, setGone] = useState<{ item: Saved; at: number } | null>(null);
  const rename = (id: string) => { setList((l) => renameSaved(l, id, text)); setEditing(""); };
  const remove = (item: Saved) => { setGone({ item, at: list.indexOf(item) }); setList((l) => l.filter((x) => x.id !== item.id)); };
  const restore = () => { if (gone) setList((l) => l.toSpliced(gone.at, 0, gone.item)); setGone(null); };
  return (
    <div className="min-h-0 grow overflow-y-auto px-5 pb-5 sm:px-7">
      {gone && <p role="status" className="mt-3 flex items-center justify-between gap-4 rounded-lg bg-sunk py-1 pl-4 pr-1 text-[15px]"><span className="min-w-0 truncate">Deleted {gone.item.name}</span><button className="btn btn-soft btn-sm shrink-0" onClick={restore}>Undo</button></p>}
      {!list.length && <p className="py-10 text-mute">Nothing here yet. Draw something, then choose Save.</p>}
      <ul>
        {list.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center gap-x-2 border-b border-line py-1.5">
            {editing === d.id ? (
              <form className="flex grow gap-2 py-1" onSubmit={(e) => { e.preventDefault(); rename(d.id); }}>
                <input autoFocus aria-label="New name" className="field" maxLength={60} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); setEditing(""); } }} />
                <button className="btn btn-main">Rename</button>
              </form>
            ) : (
              <>
                <a href={`/playground?design=${d.id}`} className="min-w-0 grow basis-52 py-2 hover:underline">
                  <span className="block truncate font-semibold">{d.name}</span>
                  <span className="num block text-sm text-mute">{d.id === current ? "Open now" : day.format(d.at)}, {d.graph.nodes.length} parts</span>
                </a>
                <button className="btn btn-soft btn-sm" aria-label={`Rename ${d.name}`} onClick={() => { setText(d.name); setEditing(d.id); }}>Rename</button>
                <button className="btn btn-soft btn-sm" aria-label={`Delete ${d.name}`} onClick={() => remove(d)}>Delete</button>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
