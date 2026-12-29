import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/page-head";
import { allCases } from "@/lib/content";
export const metadata: Metadata = { title: "Case studies", description: "Ten classic system design questions worked through in full, each with a live version of the architecture." };
export default function Page() {
  return (
    <main id="main" className="wrap pb-20">
      <PageHead title="Case studies"><p>Ten classic design questions, worked from the first estimate to the final trade-off. Each has a running version you can overload.</p></PageHead>
      <ol>
        {allCases().map((c) => (
          <li key={c.slug}><Link href={`/cases/${c.slug}`} className="grid gap-x-10 gap-y-1 border-t border-line py-6 hover:border-ink md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_9rem]">
            <span className="text-2xl font-semibold tracking-tight">{c.title}</span><span>{c.ask}<span className="mt-1 block text-[15px] text-mute">{c.focus}</span></span><span className="num text-[15px] text-mute md:text-right">{c.level}<span className="ml-3 md:ml-0 md:block">{c.minutes} min</span></span>
          </Link></li>
        ))}
      </ol>
    </main>
  );
}
