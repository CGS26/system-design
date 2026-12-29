import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/page-head";
import { LABS, LAB_GROUPS } from "@/lib/labs";
export const metadata: Metadata = { title: "Labs", description: "28 interactive experiments for ideas that are easier to see than to read: queueing, sharding, isolation levels, leader election and more." };
export default function Page() {
  return (
    <main id="main" className="wrap pb-20">
      <PageHead title="Labs"><p>{LABS.length} experiments, one idea each. Every one runs the real algorithm, so change something and see what it does.</p></PageHead>
      {LAB_GROUPS.map((g) => (
        <section key={g.name} className="grid gap-x-12 gap-y-4 border-t-2 border-ink pb-14 pt-5 lg:grid-cols-[250px_minmax(0,1fr)]">
          <div><h2 className="text-2xl">{g.name}</h2><p className="mt-1.5 text-mute">{g.about}</p></div>
          <ul className="grid gap-x-10 md:grid-cols-2">
            {LABS.filter((l) => l.group === g.name).map((l) => (
              <li key={l.slug}><Link href={`/labs/${l.slug}`} className="flex h-full flex-col border-b border-line py-4 hover:border-ink">
                <span className="flex items-baseline justify-between gap-4"><span className="text-lg font-semibold tracking-tight">{l.title}</span><span className="num shrink-0 text-sm text-mute">{l.minutes} min</span></span>
                <span className="mt-0.5 text-mute">{l.ask}</span>
              </Link></li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
