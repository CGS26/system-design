import type { Metadata } from "next";
import { PageHead } from "@/components/page-head";
import { Flashcards, MockInterview } from "@/components/practice";
import { InterviewList } from "@/components/interview/list";
import Link from "next/link";
import { allCases } from "@/lib/content";
import { CHALLENGES } from "@/lib/sim/challenges";
export const metadata: Metadata = { title: "Practice", description: "Flashcards that come back when you’re about to forget them, and timed system design interviews with a score." };
export default function Page() {
  return (
    <main id="main" className="wrap pb-20">
      <PageHead title="Practice"><p>Flashcards that return just before you’d forget them, and timed interviews that are scored.</p></PageHead>
      <section className="grid gap-x-12 gap-y-6 border-t-2 border-ink pt-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)]"><h2 className="text-3xl">Flashcards</h2><div className="min-h-80 rounded-xl bg-panel p-6 sm:p-9"><Flashcards /></div></section>
      <section id="interview" className="mt-16 border-t-2 border-ink pt-6"><h2 className="text-3xl">Mock interviews</h2><p className="mb-5 mt-2 max-w-[60ch] text-mute">45 minutes and a score out of 100. You pick the requirements, do the sums, draw the system and defend it. A simulator tests what you drew.</p><InterviewList /></section>
      <section id="real" className="mt-16 border-t-2 border-ink pt-6"><h2 className="text-3xl">Real systems</h2><p className="mb-5 mt-2 max-w-[60ch] text-mute">Large, broken and under pressure, with several problems at once. Fix each in the playground, then see whether it gets through its worst days.</p>
        <ul className="grid gap-x-12 sm:grid-cols-2">{CHALLENGES.filter((c) => c.real).map((c) => <li key={c.id} className="border-b border-line"><Link href={`/playground?challenge=${c.id}`} className="block py-4 hover:underline"><span className="font-semibold">{c.title}</span><span className="mt-0.5 block text-[15px] text-mute">{c.drills?.map((d) => d.name).join(". ")}.</span></Link></li>)}</ul></section>
      <section id="agents" className="mt-16 border-t-2 border-ink pt-6"><h2 className="text-3xl">AI agents</h2><p className="mb-5 mt-2 max-w-[60ch] text-mute">An agent can be up, fast and wrong. These are marked on whether its work is right, safe and worth what it costs.</p>
        <ul className="grid gap-x-12 sm:grid-cols-2">{CHALLENGES.filter((c) => c.agents).map((c) => <li key={c.id} className="border-b border-line"><Link href={`/playground?challenge=${c.id}`} className="block py-4 hover:underline"><span className="font-semibold">{c.title}</span><span className="mt-0.5 block text-[15px] text-mute">{c.brief.split(/(?<=[.?!]) /)[0]}</span></Link></li>)}</ul></section>
      <section id="timer" className="mt-16 border-t-2 border-ink pt-6"><h2 className="text-3xl">A timer for any question</h2><p className="mb-7 mt-2 max-w-[60ch] text-mute">For practising with a friend or on paper. There’s no score.</p><MockInterview prompts={allCases().map(({ slug, title, ask, level }) => ({ slug, title, ask, level }))} /></section>
    </main>
  );
}
