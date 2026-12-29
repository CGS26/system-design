import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/page-head";
import { Continue, DoneMark } from "@/components/progress";
import { allLessons, getLesson } from "@/lib/content";
import { TRACKS } from "@/lib/curriculum";

export const metadata: Metadata = { title: "Learn system design", description: "A complete, free course from first principles to multi-region systems, with live simulations in the lessons." };

export default function Page() {
  const lessons = allLessons();
  const hours = Math.round(lessons.reduce((a, l) => a + l.minutes, 0) / 60);
  return (
    <main id="main" className="wrap pb-20">
      <PageHead title="Learn system design"><p>{lessons.length} short lessons, about {hours} hours in all. Read them in order or jump to what you need.</p></PageHead>
      <Continue lessons={lessons.map(({ slug, title }) => ({ slug, title }))} />
      <div className="mt-14 space-y-16">
        {TRACKS.map((t) => (
          <section key={t.title} className="grid gap-x-12 gap-y-4 border-t-2 border-ink pt-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)]">
            <div className="lg:sticky lg:top-24 lg:self-start"><h2 className="text-3xl">{t.title}</h2><p className="mt-2 max-w-[38ch] text-mute">{t.about}</p></div>
            <ol>
              {t.lessons.map((s) => {
                const l = getLesson(s)!;
                return (
                  <li key={s}><Link href={`/learn/${s}`} className="flex items-center gap-5 border-b border-line py-4 hover:border-ink">
                    <DoneMark slug={s} />
                    <span className="flex-1"><span className="block text-lg font-medium">{l.title}</span><span className="block text-[15px] text-mute">{l.summary}</span></span>
                    <span className="num shrink-0 text-right text-sm text-mute">{l.minutes} min{l.sims > 0 && <span className="block text-load-ink">Interactive</span>}</span>
                  </Link></li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
    </main>
  );
}
