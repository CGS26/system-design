"use client";
import { useRef, useState } from "react";
import { CHALLENGES } from "@/lib/sim/challenges";
import { CONCEPTS } from "@/lib/sim/concepts";
import { PRESETS } from "@/lib/sim/presets";

type Tab = "Challenges" | "Concepts" | "Examples";
const TABS: Tab[] = ["Challenges", "Concepts", "Examples"];
const ABOUT: Record<Tab, string> = {
  Challenges: "A broken system, a budget and a pass mark.",
  Concepts: "One idea each, wired up and ready to break.",
  Examples: "The systems from the lessons and case studies.",
};

/** Everything that can be opened on the canvas. Plain links, so loading one resets undo and the clock. */
export function Library({ solved }: { solved: string[] }) {
  const box = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<Tab>("Challenges");
  const rows = {
    Challenges: CHALLENGES.map((c) => ({ href: `/playground?challenge=${c.id}`, title: c.title, about: c.brief, tag: solved.includes(c.id) ? "Solved" : c.level })),
    Concepts: Object.entries(CONCEPTS).map(([id, c]) => ({ href: `/playground?preset=${id}`, title: c.title, about: c.about, tag: "" })),
    Examples: Object.entries(PRESETS).filter(([id]) => !Object.hasOwn(CONCEPTS, id)).map(([id, p]) => ({ href: `/playground?preset=${id}`, title: p.title, about: "", tag: `${p.graph.nodes.length} parts` })),
  }[tab];
  return (
    <>
      <button className="btn btn-main btn-sm" onClick={() => box.current?.showModal()}>Open a design</button>
      <dialog ref={box} aria-label="Open a design" onClick={(e) => { if (e.target === box.current) box.current.close(); }}
        className="m-auto h-[min(720px,88dvh)] w-[min(860px,94vw)] rounded-2xl bg-panel p-0 text-ink shadow-2xl backdrop:bg-black/50">
        <div className="flex h-full flex-col">
          <div className="border-b border-line p-5 sm:px-7">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-2xl">Open a design</h2>
              <button className="btn btn-soft btn-sm" onClick={() => box.current?.close()}>Close</button>
            </div>
            <div className="mt-4 flex gap-1 rounded-lg bg-sunk p-1">
              {TABS.map((t) => <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)} className={`min-h-9 grow rounded-md px-2 text-[15px] ${t === tab ? "bg-raised font-semibold" : "text-mute hover:text-ink"}`}>{t}</button>)}
            </div>
            <p className="mt-3 text-[15px] text-mute">{ABOUT[tab]}</p>
          </div>
          <ul className={`min-h-0 grow overflow-y-auto px-5 pb-5 sm:px-7 ${tab === "Examples" ? "sm:grid sm:grid-cols-2 sm:gap-x-8 sm:content-start" : ""}`}>
            {rows.map((r) => (
              <li key={r.href} className="border-b border-line">
                <a href={r.href} className="block py-3.5 hover:bg-raised">
                  <span className="flex items-baseline justify-between gap-4"><span className="font-semibold">{r.title}</span><span className={`num shrink-0 text-sm ${r.tag === "Solved" ? "font-medium text-good" : "text-mute"}`}>{r.tag}</span></span>
                  {r.about && <span className="mt-0.5 block text-[15px] text-mute">{r.about}</span>}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </dialog>
    </>
  );
}
