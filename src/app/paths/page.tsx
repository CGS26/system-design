import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/page-head";
import { pathTime } from "@/lib/content";
import { PATHS } from "@/lib/paths";

export const metadata: Metadata = { title: "Learning paths", description: "Tell us your goal and get a plan: new to system design, an interview in two weeks or two days, going deeper, or building with AI." };
export default function Page() {
  return (
    <main id="main" className="wrap pb-24">
      <PageHead title="What are you here for?"><p>Pick the line that sounds like you. You’ll get a plan with only what you need, in the right order.</p></PageHead>
      <ul className="border-t-2 border-ink">
        {PATHS.map((p) => (
          <li key={p.slug}>
            <Link href={`/paths/${p.slug}`} className="group grid gap-x-12 gap-y-2 border-b border-line py-7 hover:border-ink lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
              <h2 className="text-3xl decoration-[1.5px] underline-offset-4 group-hover:underline">{p.title}</h2>
              <span><span className="block text-lg">{p.result}</span><span className="mt-1 block text-mute">{pathTime(p)}</span></span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-9 text-lg">Want everything? <Link className="link" href="/learn">Take the full course in order</Link>.</p>
    </main>
  );
}
