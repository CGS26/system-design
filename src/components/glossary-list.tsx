"use client";
import Link from "next/link";
import { useDeferredValue, useState } from "react";

export interface GlossaryRow { id: string; term: string; meaning: string; href: string; lesson: string }

export function GlossaryList({ rows }: { rows: GlossaryRow[] }) {
  const [q, setQ] = useState("");
  const words = useDeferredValue(q).toLowerCase().split(/\s+/).filter(Boolean);
  const found = rows.filter((r) => words.every((w) => `${r.term} ${r.meaning}`.toLowerCase().includes(w)));
  const letters = [...new Set(found.map((r) => r.term[0].toUpperCase()))];
  return (
    <>
      <div className="no-print flex flex-wrap items-center gap-x-6 gap-y-2">
        <input type="search" className="field max-w-md" aria-label="Filter terms" placeholder="Filter terms, such as “lock”" value={q} onChange={(e) => setQ(e.target.value)} />
        <p role="status" className="num text-mute">{found.length} of {rows.length}</p>
      </div>
      <nav aria-label="Letters" className="no-print mt-4 flex flex-wrap gap-x-1">{letters.map((l) => <a key={l} href={`#letter-${l}`} className="grid size-9 place-items-center rounded-lg text-[15px] text-mute hover:bg-panel hover:text-ink">{l}</a>)}</nav>
      {!found.length && <p className="mt-12 text-lg">No term matches “{q}”. <button className="link" onClick={() => setQ("")}>Show all of them</button></p>}
      <div className="mt-10 space-y-10">
        {letters.map((l) => (
          <section key={l} id={`letter-${l}`} className="grid gap-x-12 border-t-2 border-ink pt-4 md:grid-cols-[72px_minmax(0,1fr)]">
            <h2 className="text-3xl">{l}</h2>
            <dl>
              {found.filter((r) => r.term[0].toUpperCase() === l).map((r) => (
                <div key={r.id} id={r.id} className="grid gap-x-8 gap-y-0.5 border-b border-line py-3 target:bg-panel sm:grid-cols-[210px_minmax(0,1fr)] lg:grid-cols-[230px_minmax(0,1fr)_210px]">
                  <dt className="font-semibold">{r.term}</dt>
                  <dd>{r.meaning}</dd>
                  <dd className="sm:col-start-2 lg:col-start-3"><Link href={r.href} className="link text-[15px] text-mute hover:text-ink">{r.lesson}</Link></dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </>
  );
}
