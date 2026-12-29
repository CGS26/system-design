import type { Metadata } from "next";
import { PageHead } from "@/components/page-head";
import { Flashcards, MockInterview } from "@/components/practice";
import { allCases } from "@/lib/content";
export const metadata: Metadata = { title: "Practice", description: "Flashcards that come back when you’re about to forget them, and a timed system design interview." };
export default function Page() {
  return (
    <main id="main" className="wrap pb-20">
      <PageHead title="Practice"><p>Flashcards that return just before you’d forget them, and a timed interview to rehearse the real thing.</p></PageHead>
      <section className="grid gap-x-12 gap-y-6 border-t-2 border-ink pt-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)]"><h2 className="text-3xl">Flashcards</h2><div className="min-h-80 rounded-xl bg-panel p-6 sm:p-9"><Flashcards /></div></section>
      <section id="interview" className="mt-16 border-t-2 border-ink pt-6"><h2 className="mb-7 text-3xl">Timed interview</h2><MockInterview prompts={allCases().map(({ slug, title, ask, level }) => ({ slug, title, ask, level }))} /></section>
    </main>
  );
}
