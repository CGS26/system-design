"use client";
import Link from "next/link";
import { useState } from "react";
import { Choice } from "./labs/ui";
import { LEVELS } from "@/lib/curriculum";

export interface CaseRow { slug: string; title: string; ask: string; level: string; kind: string; focus: string; minutes: number }

export function CaseList({ cases }: { cases: CaseRow[] }) {
  const [level, setLevel] = useState("All");
  const [kind, setKind] = useState("All");
  const kinds = [...new Set(cases.map((c) => c.kind))].sort();
  const found = cases.filter((c) => (level === "All" || c.level === level) && (kind === "All" || c.kind === kind));
  return (
    <>
      <div className="grid items-end gap-x-6 gap-y-4 sm:grid-cols-[auto_14rem_1fr]">
        <Choice label="Level" value={level} options={["All", ...LEVELS.map((l) => l.name)].map((l) => [l, l] as const)} onChange={setLevel} />
        <div><label htmlFor="case-kind" className="mb-1 block text-[15px]">Kind of product</label><select id="case-kind" className="field" value={kind} onChange={(e) => setKind(e.target.value)}><option value="All">Every kind</option>{kinds.map((k) => <option key={k}>{k}</option>)}</select></div>
        <p role="status" className="num text-mute sm:pb-2.5 sm:text-right">{found.length} of {cases.length}</p>
      </div>
      {!found.length && <p className="mt-12 text-lg">No {level.toLowerCase()} case of that kind yet. <button className="link" onClick={() => setLevel("All")}>Show every level</button></p>}
      <div className="mt-12 space-y-14">
        {LEVELS.map((l) => {
          const rows = found.filter((c) => c.level === l.name);
          return rows.length > 0 && (
            <section key={l.name} className="grid gap-x-12 gap-y-3 border-t-2 border-ink pt-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.6fr)]">
              <div className="lg:sticky lg:top-24 lg:self-start"><h2 className="text-3xl">{l.name}</h2><p className="mt-2 max-w-[38ch] text-mute">{l.about}</p></div>
              <ol>
                {rows.map((c) => (
                  <li key={c.slug}><Link href={`/cases/${c.slug}`} className="flex items-start justify-between gap-6 border-b border-line py-4 hover:border-ink">
                    <span><span className="block text-xl font-semibold tracking-tight">{c.title}</span><span className="mt-0.5 block max-w-[62ch]">{c.ask}</span><span className="mt-1 block text-[15px] text-mute">{c.focus}</span></span>
                    <span className="num shrink-0 text-right text-[15px] text-mute">{c.kind}<span className="block">{c.minutes} min</span></span>
                  </Link></li>
                ))}
              </ol>
            </section>
          );
        })}
      </div>
    </>
  );
}
