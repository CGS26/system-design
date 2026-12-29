import Link from "next/link";
import { Hero } from "@/components/hero";
import { LatencyBars } from "@/components/latency-bars";
import { allCases, allLessons, slugify } from "@/lib/content";
import { LEVELS, TRACKS } from "@/lib/curriculum";
import { PATHS } from "@/lib/paths";
import { LABS } from "@/lib/labs";
import { CHALLENGES } from "@/lib/sim/challenges";
/** Whole systems worth showing on the front page. */
const HARD = ["friday-night", "bank-region", "agent-refunds", "agent-company"];

const WAYS = [
  { who: "I’m new to this", what: "Four weeks from what happens when a page loads to your first complete design. New words are explained as they come up.", go: "See the beginner’s path", href: "/paths/new" },
  { who: "I have an interview", what: "A plan for two weeks or two days, with timed interviews that score your design out of 100.", go: "Plan for my interview", href: "/paths/interview" },
  { who: "I build things already", what: "Skip the basics. Learn why systems fail, then fix broken ones with a budget and a pass mark.", go: "Go deeper", href: "/paths/senior" },
  { who: "I’m building an AI agent", what: "Make it right on long tasks, safe around strangers’ text, and worth what it costs. Practise on agents that aren’t.", go: "Learn to design agents", href: "/paths/agents" },
];

export default function Home() {
  const lessons = allLessons();
  return (
    <main id="main">
      <section className="wrap grid items-end gap-x-12 gap-y-6 pb-9 pt-10 sm:pt-14 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <h1 className="text-[clamp(40px,6.2vw,76px)] leading-[0.98] tracking-[-0.035em]">Learn system design by breaking systems</h1>
        <div>
          <p className="max-w-[46ch] text-lg">Lessons with live systems inside them. Push the traffic up, pull a server out, and see exactly why the design holds or falls over. All of it is free, with no account.</p>
          <div className="mt-5 flex flex-wrap gap-2"><Link href="/learn" className="btn btn-main">Start learning</Link><Link href="/playground" className="btn btn-soft">Open the playground</Link></div>
        </div>
      </section>
      <Hero />

      <section className="wrap py-16 sm:py-24">
        <h2 className="text-[clamp(28px,3.6vw,44px)]">Where are you starting from?</h2>
        <div className="mt-8 grid md:grid-cols-2 xl:grid-cols-4">
          {WAYS.map((w) => (
            <Link key={w.href} href={w.href} className="group flex flex-col border-t-2 border-ink py-6 md:pr-10">
              <h3 className="text-2xl">{w.who}</h3>
              <p className="mt-2 text-mute">{w.what}</p>
              <span className="mt-auto pt-5 font-medium underline decoration-line decoration-[1.5px] underline-offset-4 group-hover:decoration-ink">{w.go}</span>
            </Link>
          ))}
        </div>
        <p className="mt-6 text-lg"><Link href="/paths" className="link">See all {PATHS.length} paths</Link></p>
      </section>

      <section className="wrap py-16 sm:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="max-w-[24ch] text-[clamp(28px,3.6vw,44px)]">{allCases().length} real systems, from a first blog to a stock exchange</h2>
          <Link href="/cases" className="link font-medium">Browse them all</Link>
        </div>
        <div className="mt-9 grid gap-x-12 gap-y-10 md:grid-cols-3">
          {LEVELS.map((l) => (
            <div key={l.name}>
              <h3 className="border-b-2 border-ink pb-2 text-xl">{l.name}</h3>
              <ul>{allCases().filter((c) => c.level === l.name).map((c) => <li key={c.slug}><Link href={`/cases/${c.slug}`} className="flex min-h-11 items-center justify-between gap-3 border-b border-line py-1.5 text-[15px] hover:border-ink">{c.title}<span className="shrink-0 text-sm text-mute">{c.kind}</span></Link></li>)}</ul>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-inv text-inv-ink">
        <div className="wrap grid gap-x-16 gap-y-10 py-16 sm:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
          <div>
            <h2 className="text-[clamp(28px,3.6vw,44px)]">{CHALLENGES.length} systems are on fire</h2>
            <p className="mt-4 max-w-[42ch] text-lg opacity-80">Each one has a real problem, a limited budget and a pass mark. Rebuild it on the canvas, then run the test. It’s graded by simulation, so any design that works is right.</p>
          </div>
          <ol>
            {CHALLENGES.filter((c, i) => (c.real || c.agents ? HARD.includes(c.id) : i % 3 === 0)).map((c) => (
              <li key={c.id}>
                <Link href={`/playground?challenge=${c.id}`} className="flex min-h-14 items-center justify-between gap-4 border-b border-current/20 py-2 hover:border-current">
                  <span className="text-xl font-medium">{c.title}</span><span className="shrink-0 text-[15px] opacity-70">{c.level}</span>
                </Link>
              </li>
            ))}
            <li><Link href="/playground?challenge=first-thousand" className="inline-flex min-h-14 items-center text-lg underline underline-offset-4">Start from the first of {CHALLENGES.length}</Link></li>
          </ol>
        </div>
      </section>

      <section className="wrap py-16 sm:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-[clamp(28px,3.6vw,44px)]">{lessons.length} lessons, in the order you’ll need them</h2>
          <Link href="/learn" className="link font-medium">See the full course</Link>
        </div>
        <div className="mt-9 grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {TRACKS.map((t) => (
            <Link key={t.title} href={`/learn#${slugify(t.title)}`} className="flex flex-col border-t-2 border-ink pt-4 hover:border-load">
              <h3 className="text-xl">{t.title}</h3>
              <p className="mb-3 mt-1.5 text-[15px] text-mute">{t.about}</p>
              <p className="num mt-auto text-[15px]">{t.lessons.length} lessons, {t.level.toLowerCase()}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="border-y border-line bg-panel">
        <div className="wrap py-16 sm:py-24">
          <div>
            <div className="flex flex-wrap items-end justify-between gap-4"><h2 className="text-[clamp(28px,3.6vw,44px)]">Labs for the ideas that don’t click on paper</h2><Link href="/labs" className="link font-medium">See all {LABS.length} labs</Link></div>
            <ul className="mt-6 grid gap-x-12 md:grid-cols-2">{LABS.filter((_, i) => i % 3 === 0).map((l) => <li key={l.slug}><Link href={`/labs/${l.slug}`} className="block border-b border-line py-3 hover:border-ink"><span className="font-medium">{l.title}</span><span className="block text-[15px] text-mute">{l.ask}</span></Link></li>)}</ul>
          </div>
        </div>
      </section>

      <section className="wrap py-16 sm:py-24">
        <h2 className="max-w-[24ch] text-[clamp(28px,3.6vw,44px)]">A trip across an ocean is a million times slower than memory</h2>
        <p className="mb-8 mt-3 max-w-[60ch] text-lg text-mute">One table from the <Link className="link text-ink" href="/cheatsheet">cheat sheet</Link>. Each gridline is ten times slower than the last. The right-hand column stretches one nanosecond to one second.</p>
        <LatencyBars />
      </section>

      <section className="bg-load text-black">
        <div className="wrap flex flex-wrap items-end justify-between gap-8 py-14 sm:py-20">
          <h2 className="max-w-[16ch] text-[clamp(34px,5vw,64px)] leading-none">Every part of this is free</h2>
          <div><p className="max-w-[36ch] text-lg">No sign-up, no email, no locked lessons. Your progress stays in your browser.</p><Link href="/learn/thinking-in-systems" className="btn mt-5 bg-black text-white">Start the first lesson</Link></div>
        </div>
      </section>
    </main>
  );
}
