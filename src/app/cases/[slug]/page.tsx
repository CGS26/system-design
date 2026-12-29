import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Markdown } from "@/components/markdown";
import { Toc } from "@/components/toc";
import { getCase, slugify } from "@/lib/content";
import { getInterview } from "@/lib/interviews";
import { CASE_ORDER } from "@/lib/curriculum";

// Every page is known at build time, so anything else is a real 404.
export const dynamicParams = false;
export const generateStaticParams = () => CASE_ORDER.map((slug) => ({ slug }));
export async function generateMetadata({ params }: PageProps<"/cases/[slug]">): Promise<Metadata> {
  const c = getCase((await params).slug);
  return c ? { title: `${c.title} system design`, description: c.ask } : {};
}
export default async function Page({ params }: PageProps<"/cases/[slug]">) {
  const { slug } = await params;
  const c = getCase(slug);
  if (!c) notFound();
  const next = getCase(CASE_ORDER[(CASE_ORDER.indexOf(slug) + 1) % CASE_ORDER.length])!;
  return (
    <div className="wrap grid gap-x-12 pb-20 lg:grid-cols-[200px_minmax(0,1fr)]">
      <nav aria-label="On this page" className="hidden pt-16 lg:block"><div className="sticky top-24"><Link href="/cases" className="text-sm text-mute hover:text-ink">All case studies</Link><div className="mt-3"><Toc items={c.headings.map((title) => ({ id: slugify(title), title }))} /></div></div></nav>
      <main id="main" className="min-w-0">
        <header className="pb-4 pt-10 sm:pt-16"><p className="text-[15px] text-mute">{c.level}, {c.kind.toLowerCase()}, {c.minutes} minutes</p><h1 className="mt-2 text-[clamp(34px,5vw,56px)] leading-none tracking-[-0.03em]">{c.title}</h1><p className="mt-4 max-w-[56ch] text-xl text-mute">{c.ask}</p></header>
        <Markdown source={c.body} />
        <div className="mt-12 flex flex-wrap justify-between gap-x-8 border-t-2 border-ink pt-5"><Link className="link flex min-h-11 items-center" href={getInterview(slug) ? `/interview/${slug}` : "/practice#timer"}>{getInterview(slug) ? "Try this as a mock interview" : "Practise this against the clock"}</Link><Link className="link flex min-h-11 items-center font-medium" href={`/cases/${next.slug}`}>Next: {next.title}</Link></div>
      </main>
    </div>
  );
}
