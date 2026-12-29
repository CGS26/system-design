import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PathSteps } from "@/components/path-steps";
import { describeStep, pathTime } from "@/lib/content";
import { PATHS, getPath } from "@/lib/paths";

export const dynamicParams = false;
export const generateStaticParams = () => PATHS.map(({ slug }) => ({ slug }));
export async function generateMetadata({ params }: PageProps<"/paths/[slug]">): Promise<Metadata> {
  const p = getPath((await params).slug);
  return p ? { title: p.title, description: `${p.result} ${pathTime(p)}.` } : {};
}
export default async function Page({ params }: PageProps<"/paths/[slug]">) {
  const p = getPath((await params).slug);
  if (!p) notFound();
  return (
    <main id="main" className="wrap pb-24">
      <header className="pb-9 pt-10 sm:pt-16">
        <p className="text-[15px] text-mute"><Link className="hover:text-ink" href="/paths">All paths</Link></p>
        <h1 className="mt-2 max-w-[18ch] text-[clamp(36px,5.4vw,64px)] leading-none tracking-[-0.03em]">{p.title}</h1>
        <p className="mt-5 max-w-[60ch] text-lg text-mute">{p.who}</p>
        <p className="mt-3 max-w-[60ch] text-lg"><strong className="font-semibold">By the end:</strong> {p.result}</p>
        <p className="mt-3 text-mute">{pathTime(p)}</p>
      </header>
      <PathSteps slug={p.slug} stages={p.stages.map((s) => ({ ...s, steps: s.steps.map(describeStep) }))} />
    </main>
  );
}
