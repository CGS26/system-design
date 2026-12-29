import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/page-head";
import { LABS } from "@/lib/labs";
export const metadata: Metadata = { title: "Labs", description: "Eight small experiments for ideas that are easier to see than to read: hashing, quorums, leader election and more." };
export default function Page() {
  return (
    <main id="main" className="wrap pb-20">
      <PageHead title="Labs"><p>Small experiments, one idea each. Change something and see what it does.</p></PageHead>
      <ul className="grid gap-x-12 md:grid-cols-2">
        {LABS.map((l) => (
          <li key={l.slug}><Link href={`/labs/${l.slug}`} className="flex h-full flex-col border-t-2 border-ink pb-10 pt-5 hover:bg-panel">
            <span className="flex items-baseline justify-between gap-4"><span className="text-2xl font-semibold tracking-tight">{l.title}</span><span className="num shrink-0 text-sm text-mute">{l.minutes} min</span></span>
            <span className="mt-1 text-lg text-mute">{l.ask}</span>
          </Link></li>
        ))}
      </ul>
    </main>
  );
}
