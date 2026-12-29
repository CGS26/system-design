import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Markdown } from "@/components/markdown";
import { DoneMark, FinishButton } from "@/components/progress";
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
  const at = LESSON_ORDER.indexOf(slug);
  const prev = getLesson(LESSON_ORDER[at - 1]), next = getLesson(LESSON_ORDER[at + 1]);
  return (
    <div className="wrap grid gap-x-12 pb-20 lg:grid-cols-[200px_minmax(0,1fr)]">
      <nav aria-label={track.title} className="hidden pt-16 lg:block">
        <div className="sticky top-24">
          <Link href="/learn" className="text-sm text-mute hover:text-ink">All lessons</Link>
          <p className="mb-2 mt-3 font-semibold">{track.title}</p>
          <ul>{track.lessons.map((s) => <li key={s}><Link href={`/learn/${s}`} aria-current={s === slug ? "page" : undefined} className={`flex min-h-10 items-center justify-between gap-2 py-1 text-[15px] leading-snug ${s === slug ? "font-semibold" : "text-mute hover:text-ink"}`}>{getLesson(s)!.title}<DoneMark slug={s} /></Link></li>)}</ul>
        </div>
      </nav>
      <main id="main" className="min-w-0">
        <header className="pb-9 pt-10 sm:pt-16">
          <p className="text-[15px] text-mute"><Link href="/learn" className="hover:text-ink">{track.title}</Link>, {lesson.minutes} minutes</p>
          <h1 className="mt-2 text-[clamp(34px,5vw,56px)] leading-none tracking-[-0.03em]">{lesson.title}</h1>
          <p className="mt-4 max-w-[56ch] text-xl text-mute">{lesson.summary}</p>
          {lesson.headings.length > 2 && <ul className="mt-6 flex flex-wrap gap-x-5 text-[15px]">{lesson.headings.map((h) => <li key={h}><a className="link inline-flex min-h-9 items-center" href={`#${slugify(h)}`}>{h}</a></li>)}</ul>}
        </header>
        <Markdown source={lesson.body} />
        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t-2 border-ink pt-6">
          <FinishButton slug={slug} />
          <div className="flex flex-wrap gap-x-6">{prev && <Link className="link flex min-h-11 items-center" href={`/learn/${prev.slug}`}>Back: {prev.title}</Link>}{next ? <Link className="link flex min-h-11 items-center font-medium" href={`/learn/${next.slug}`}>Next: {next.title}</Link> : <Link className="link flex min-h-11 items-center font-medium" href="/cases">Next: case studies</Link>}</div>
        </div>
      </main>
    </div>
  );
}
