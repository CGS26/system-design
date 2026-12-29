import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Interview } from "@/components/interview";
import { getLesson } from "@/lib/content";
import { INTERVIEWS, getInterview } from "@/lib/interviews";

export const dynamicParams = false;
export const generateStaticParams = () => INTERVIEWS.map(({ slug }) => ({ slug }));
export async function generateMetadata({ params }: PageProps<"/interview/[slug]">): Promise<Metadata> {
  const i = getInterview((await params).slug);
  return i ? { title: `${i.title} mock interview`, description: `${i.prompt} A free, timed system design interview with a score.` } : {};
}
export default async function Page({ params }: PageProps<"/interview/[slug]">) {
  const i = getInterview((await params).slug);
  if (!i) notFound();
  const lessons = Object.fromEntries(i.decisions.map((d) => [d.lesson, getLesson(d.lesson)!.title]));
  return (
    <main id="main" className="wrap pb-24">
      <header className="pb-9 pt-10 sm:pt-16"><p className="text-[15px] text-mute"><Link className="hover:text-ink" href="/practice#interview">Mock interview</Link>, {i.level.toLowerCase()}</p><h1 className="mt-2 text-[clamp(34px,5vw,56px)] leading-none tracking-[-0.03em]">{i.title}</h1><p className="mt-4 max-w-[56ch] text-xl text-mute">{i.prompt}</p></header>
      <Interview slug={i.slug} lessons={lessons} />
    </main>
  );
}
