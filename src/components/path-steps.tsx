"use client";
import Link from "next/link";
import { EMPTY, useDone, useStored } from "@/lib/store";
import { NO_BESTS } from "./interview/session";

export interface Step { href: string; title: string; kind: string; minutes: number }
export interface StageView { when: string; goal: string; steps: Step[] }

/** Lessons, challenges and interviews tick themselves. Anything else can be ticked by hand. */
function useFinished() {
  const [done] = useDone();
  const [solved] = useStored<string[]>("solved", EMPTY);
  const [bests] = useStored("interviews", NO_BESTS);
  const [ticks, setTicks] = useStored<string[]>("ticks", EMPTY);
  const auto = (h: string) =>
    h.startsWith("/learn/") ? done.includes(h.slice(7))
    : h.startsWith("/playground?challenge=") ? solved.includes(h.slice(22))
    : h.startsWith("/interview/") ? Boolean(bests[h.slice(11)])
    : false;
  return {
    auto, yes: (h: string) => auto(h) || ticks.includes(h),
    flip: (h: string) => setTicks((t) => (t.includes(h) ? t.filter((x) => x !== h) : [...t, h])),
  };
}

export function PathSteps({ slug, stages }: { slug: string; stages: StageView[] }) {
  const { auto, yes, flip } = useFinished();
  const [chosen, setChosen] = useStored("path", "");
  const all = [...new Map(stages.flatMap((s) => s.steps).map((s) => [s.href, s])).values()];
  const finished = all.filter((s) => yes(s.href)).length;
  const next = all.find((s) => !yes(s.href));
  const left = all.filter((s) => !yes(s.href)).reduce((a, s) => a + s.minutes, 0);
  const keep = () => { if (chosen !== slug) setChosen(slug); };
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {next ? <Link href={next.href} onClick={keep} className="btn btn-main">{finished ? "Continue" : "Start"}: {next.title}</Link> : <p className="text-xl font-semibold">You’ve finished this path.</p>}
        <p className="num text-mute">{finished} of {all.length} done{left > 0 && `, about ${left >= 90 ? `${Math.round(left / 60)} hours` : `${left} minutes`} left`}</p>
      </div>
      <div className="mt-4 h-2 max-w-xl overflow-hidden rounded-full bg-sunk" role="progressbar" aria-label="Path progress" aria-valuemin={0} aria-valuemax={all.length} aria-valuenow={finished}><div className="h-full bg-inv" style={{ width: `${(finished / all.length) * 100}%` }} /></div>
      <div className="mt-14 space-y-14">
        {stages.map((st) => (
          <section key={st.when} className="grid gap-x-12 gap-y-4 border-t-2 border-ink pt-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)]">
            <div className="lg:sticky lg:top-24 lg:self-start"><p className="text-[15px] text-mute">{st.when}</p><h2 className="mt-1 max-w-[20ch] text-2xl">{st.goal}</h2></div>
            <ol>
              {st.steps.map((s) => {
                const ok = yes(s.href);
                return (
                  <li key={s.href} className="flex items-center gap-2 border-b border-line">
                    <button aria-pressed={ok} aria-label={`Done: ${s.title}`} disabled={auto(s.href)} onClick={() => flip(s.href)} className="grid size-11 shrink-0 place-items-center disabled:!opacity-100">
                      <span aria-hidden className={`grid size-6 place-items-center rounded-full text-sm ${ok ? "bg-inv text-inv-ink" : "shadow-[inset_0_0_0_1.5px_var(--line)]"}`}>{ok ? "✓" : ""}</span>
                    </button>
                    <Link href={s.href} onClick={keep} className="flex min-h-14 min-w-0 flex-1 items-center justify-between gap-4 py-2.5">
                      <span className={`text-lg ${ok ? "text-mute" : "font-medium"}`}>{s.title}</span>
                      <span className="num shrink-0 text-right text-sm text-mute">{s.kind}<span className="block">{s.minutes} min</span></span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
    </>
  );
}

/** Shown on the course page once someone has set off along a path. */
export function PathNudge({ paths }: { paths: { slug: string; title: string; hrefs: string[] }[] }) {
  const [chosen] = useStored("path", "");
  const { yes } = useFinished();
  const p = paths.find((x) => x.slug === chosen);
  if (!p) return <p className="mt-6"><Link href="/paths" className="link font-medium">Not sure where to start? Choose a path for your goal</Link></p>;
  return <p className="num mt-6"><Link href={`/paths/${p.slug}`} className="link font-medium">Back to your path: {p.title}</Link><span className="text-mute">, {p.hrefs.filter(yes).length} of {p.hrefs.length} done</span></p>;
}
