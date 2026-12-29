import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Markdown } from "@/components/markdown";
import { DoneMark, FinishButton } from "@/components/progress";
import { Toc } from "@/components/toc";
import { getLesson, slugify, trackOf } from "@/lib/content";
import { LESSON_ORDER } from "@/lib/curriculum";

// Every page is known at build time, so anything else is a real 404.
export const dynamicParams = false;
export const generateStaticParams = () => LESSON_ORDER.map((slug) => ({ slug }));
export async function generateMetadata({ params }: PageProps<"/learn/[slug]">): Promise<Metadata> {
  const l = getLesson((await params).slug);
  return l ? { title: l.title, description: l.summary } : {};
}

export default async function Page({ params }: PageProps<"/learn/[slug]">) {
  const { slug } = await params;
  const lesson = getLesson(slug);
  if (!lesson) notFound();
  const track = trackOf(slug);
  const sections = lesson.headings.map((title) => ({ id: slugify(title), title }));
  const at = LESSON_ORDER.indexOf(slug);
  const prev = getLesson(LESSON_ORDER[at - 1]), next = getLesson(LESSON_ORDER[at + 1]);
  return (
    <div className="wrap grid gap-x-12 pb-20 lg:grid-cols-[200px_minmax(0,1fr)]">
      <nav aria-label="On this page" className="hidden pt-16 lg:block">
        <div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto pb-6">
          <Link href="/learn" className="text-sm text-mute hover:text-ink">All lessons</Link>
          <div className="mt-3"><Toc items={sections} /></div>
        </div>
      </nav>
      <main id="main" className="min-w-0">
        <header className="pb-9 pt-10 sm:pt-16">
          <p className="text-[15px] text-mute"><Link href={`/learn#${slugify(track.title)}`} className="hover:text-ink">{track.title}</Link>, {track.level.toLowerCase()}, {lesson.minutes} minutes</p>
          <h1 className="mt-2 text-[clamp(34px,5vw,56px)] leading-none tracking-[-0.03em]">{lesson.title}</h1>
          <p className="mt-4 max-w-[56ch] text-xl text-mute">{lesson.summary}</p>
          <details className="mt-6 border-y border-line lg:hidden">
            <summary className="flex min-h-12 items-center font-medium">On this page</summary>
            <ul className="pb-3">{sections.map((h) => <li key={h.id}><a className="flex min-h-11 items-center text-mute hover:text-ink" href={`#${h.id}`}>{h.title}</a></li>)}</ul>
          </details>
        </header>
        <Markdown source={lesson.body} />
        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t-2 border-ink pt-6">
          <FinishButton slug={slug} />
          <div className="flex flex-wrap gap-x-6">{prev && <Link className="link flex min-h-11 items-center" href={`/learn/${prev.slug}`}>Back: {prev.title}</Link>}{next ? <Link className="link flex min-h-11 items-center font-medium" href={`/learn/${next.slug}`}>Next: {next.title}</Link> : <Link className="link flex min-h-11 items-center font-medium" href="/cases">Next: case studies</Link>}</div>
        </div>
        <nav aria-label={track.title} className="mt-14">
          <h2 className="text-2xl">More in {track.title.toLowerCase()}</h2>
          <ul className="mt-3 grid gap-x-12 sm:grid-cols-2">{track.lessons.filter((s) => s !== slug).map((s) => <li key={s}><Link href={`/learn/${s}`} className="flex min-h-12 items-center justify-between gap-3 border-b border-line hover:border-ink">{getLesson(s)!.title}<DoneMark slug={s} /></Link></li>)}</ul>
        </nav>
      </main>
    </div>
  );
}
