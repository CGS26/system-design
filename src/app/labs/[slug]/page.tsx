import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Lab } from "@/components/labs";
import { getLesson } from "@/lib/content";
import { LABS } from "@/lib/labs";

// Every page is known at build time, so anything else is a real 404.
export const dynamicParams = false;
export const generateStaticParams = () => LABS.map(({ slug }) => ({ slug }));
export async function generateMetadata({ params }: PageProps<"/labs/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const l = LABS.find((x) => x.slug === slug);
  return l ? { title: `${l.title} lab`, description: l.ask } : {};
}
export default async function Page({ params }: PageProps<"/labs/[slug]">) {
  const { slug } = await params;
  const at = LABS.findIndex((x) => x.slug === slug);
  if (at < 0) notFound();
  const lab = LABS[at], next = LABS[(at + 1) % LABS.length];
  return (
    <main id="main" className="wrap pb-20">
      <header className="pb-2 pt-10 sm:pt-14"><p className="text-[15px] text-mute"><Link href="/labs" className="hover:text-ink">Labs</Link></p><h1 className="mt-1 text-[clamp(32px,4.6vw,52px)] leading-none">{lab.title}</h1><p className="mt-3 text-xl text-mute">{lab.ask}</p></header>
      <Lab slug={lab.slug} />
      <p className="flex flex-wrap gap-x-8"><Link className="link flex min-h-11 items-center" href={`/learn/${lab.lesson}`}>Read the lesson: {getLesson(lab.lesson)!.title}</Link><Link className="link flex min-h-11 items-center font-medium" href={`/labs/${next.slug}`}>Next lab: {next.title}</Link></p>
    </main>
  );
}
