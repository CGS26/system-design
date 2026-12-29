import type { Metadata } from "next";
import Link from "next/link";
import { LatencyBars } from "@/components/latency-bars";
import { PageHead } from "@/components/page-head";
import { PrintButton } from "@/components/print-button";
import { FORMULAS, SHEETS } from "@/lib/cheats";
export const metadata: Metadata = { title: "Cheat sheet", description: "Latency numbers, availability, database choice, formulas, reliability patterns and an interview plan on one printable page." };
export default function Page() {
  return (
    <main id="main" className="wrap pb-20">
      <PageHead title="Cheat sheet"><p>The numbers, choices and patterns worth keeping within reach. For the meaning of a word, see the <Link href="/glossary" className="link text-ink">glossary</Link>.</p></PageHead>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1"><PrintButton /><nav aria-label="Sections" className="no-print flex flex-wrap gap-x-5">{SHEETS.map((s) => <a key={s.id} href={`#${s.id}`} className="link inline-flex min-h-10 items-center text-[15px]">{s.title}</a>)}<a href="#formulas" className="link inline-flex min-h-10 items-center text-[15px]">Formulas</a></nav></div>
      <div className="mt-14 space-y-16">
        {SHEETS.map((s) => (
          <section key={s.id} id={s.id} className="border-t-2 border-ink pt-5">
            <h2 className="text-3xl">{s.title}</h2><p className="mb-5 mt-1.5 max-w-[65ch] text-mute">{s.note}</p>
            {s.scale ? <LatencyBars /> : (
              <div className="tbl" tabIndex={0} role="region" aria-label={s.title}><table className="num"><thead><tr>{s.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{s.rows.map((r) => <tr key={r[0]}>{r.map((c, i) => (i ? <td key={i}>{c}</td> : <th key={i} scope="row" className="!border-b !border-line !font-medium !align-top">{c}</th>))}</tr>)}</tbody></table></div>
            )}
          </section>
        ))}
        <section id="formulas" className="border-t-2 border-ink pt-5"><h2 className="text-3xl">Formulas</h2><dl className="mt-4 grid gap-x-12 md:grid-cols-2">{FORMULAS.map(([k, v]) => <div key={k} className="border-b border-line py-3"><dt className="text-[15px] text-mute">{k}</dt><dd className="num text-lg font-medium">{v}</dd></div>)}</dl></section>
      </div>
    </main>
  );
}
