"use client";
import Link from "next/link";
import { useRef, type ReactNode } from "react";
import { Diagram } from "../diagram";
import { Clock } from "./clock";
import { MINUTES, NO_BESTS, NO_SESSION, deadline, isLate, type Session } from "./session";
import { WEIGHTS, asChallenge, blank, closeness, getInterview, parseAmount, score, verdictFor, type Interview as Question } from "@/lib/interviews";
import { compact } from "@/lib/format";
import { tidy } from "@/lib/sim/analyse";
import { grade, repaired } from "@/lib/sim/challenges";
import { clean } from "@/lib/sim/codec";
import { settle } from "@/lib/sim/engine";
import { useStored } from "@/lib/store";
import type { Graph } from "@/lib/sim/types";

const STAGES = ["Requirements", "Estimates", "Design", "Decisions"] as const;

type Props = { slug: string; lessons: Record<string, string> };
/** The outer element outlives every step, so each one can open at its top. */
export function Interview(props: Props) {
  const top = useRef<HTMLDivElement>(null);
  return <div ref={top} className="scroll-mt-20"><Steps {...props} toTop={() => top.current?.scrollIntoView({ block: "start" })} /></div>;
}

function Steps({ slug, lessons, toTop }: Props & { toTop: () => void }) {
  const q = getInterview(slug)!;
  const [s, setS] = useStored<Session | null>(`interview:${slug}`, NO_SESSION);
  const [bests, setBests] = useStored("interviews", NO_BESTS);
  const go = (stage: number) => { setS((x) => x && { ...x, stage, locked: x.locked || stage === 2 }); toTop(); };
  const begin = () => { setS({ ...blank(q), endsAt: deadline(), stage: 0 }); toTop(); };
  const finish = () => {
    if (!s) return;
    const c = asChallenge(q);
    const graph = s.graph && clean({ graph: s.graph, traffic: q.traffic })?.graph;
    const verdict = grade(graph ? repaired(graph) : c.start, c);
    const marks = score(q, s, graph ? verdict : null);
    setS({ ...s, result: { score: marks, verdict, late: isLate(s.endsAt) } });
    setBests((b) => ({ ...b, [slug]: { best: Math.max(marks.total, b[slug]?.best ?? 0), tries: (b[slug]?.tries ?? 0) + 1 } }));
    toTop();
  };

  if (!s)
    return (
      <div className="grid gap-10 border-t-2 border-ink pt-7 lg:grid-cols-2 lg:gap-16">
        <div>
          <h2 className="text-2xl">How it works</h2>
          <ol className="mt-4 list-decimal space-y-2 pl-5 marker:text-mute">
            <li>Choose what matters most.</li>
            <li>Work out the numbers.</li>
            <li>Draw your design in the playground, under real load.</li>
            <li>Make three hard choices.</li>
          </ol>
          <p className="mt-5 text-mute">Nothing is marked until you finish. The clock keeps running if you close the page, as it would in the room. Running over costs no marks.</p>
          <button className="btn btn-main mt-7" onClick={begin}>Start {MINUTES} minutes</button>
        </div>
        <div>
          <h2 className="text-2xl">How it’s scored</h2>
          <dl className="mt-4">
            {([["Requirements", WEIGHTS.needs, "Did you pick the three that shape the design?"], ["Estimates", WEIGHTS.estimates, "Within a factor of two is full marks."], ["Design", WEIGHTS.design, "The simulator sends it traffic, then breaks parts of it."], ["Decisions", WEIGHTS.decisions, "One sound answer each, with the reason afterwards."]] as const).map(([k, w, about]) => (
              <div key={k} className="grid grid-cols-[1fr_auto] border-b border-line py-3"><dt className="font-medium">{k}</dt><dd className="num font-medium">{w}</dd><dd className="col-span-2 text-[15px] text-mute">{about}</dd></div>
            ))}
          </dl>
          {bests[slug] && <p className="num mt-5">Your best is {bests[slug].best} of 100, after {bests[slug].tries} {bests[slug].tries === 1 ? "try" : "tries"}.</p>}
        </div>
      </div>
    );

  if (s.result) return <Result q={q} s={s} lessons={lessons} onAgain={() => { setS(null); toTop(); }} />;

  const answered = [s.needs.length === 3, s.estimates.every((e) => parseAmount(e) !== null), Boolean(s.graph), s.decisions.every((d) => d !== null)];
  const skipped = STAGES.filter((_, i) => !answered[i]);
  return (
    <div>
      <div className="sticky top-15 z-20 -mx-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b-2 border-ink bg-bg px-2 py-3">
        <ol className="flex flex-wrap gap-1">
          {STAGES.map((name, i) => <li key={name}><button aria-current={s.stage === i ? "step" : undefined} onClick={() => go(i)} className={`min-h-10 rounded-lg px-3 text-[15px] ${s.stage === i ? "bg-inv font-semibold text-inv-ink" : "text-mute hover:text-ink"}`}>{name}{answered[i] && <span aria-label=", answered"> ✓</span>}</button></li>)}
        </ol>
        <Clock endsAt={s.endsAt} className="text-2xl font-semibold" />
      </div>

      <div className="grid gap-x-16 gap-y-10 pt-8 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <section>
          {s.stage === 0 && (
            <fieldset>
              <legend className="text-2xl font-semibold tracking-tight">Which three matter most?</legend>
              <p className="mt-2 text-mute">All of these sound reasonable. Pick the ones worth designing around. {s.needs.length} of 3 chosen.</p>
              <div className="mt-5 space-y-2">
                {q.needs.map((x, k) => {
                  const on = s.needs.includes(k);
                  return <label key={x.text} className={`flex min-h-14 items-center gap-4 rounded-lg px-4 py-3 ${on ? "bg-raised shadow-[inset_0_0_0_2px_var(--ink)]" : "bg-panel"} ${!on && s.needs.length === 3 ? "opacity-55" : "cursor-pointer"}`}><input type="checkbox" className="size-5 shrink-0 accent-(--ink)" checked={on} disabled={!on && s.needs.length === 3} onChange={() => setS({ ...s, needs: on ? s.needs.filter((y) => y !== k) : [...s.needs, k] })} />{x.text}</label>;
                })}
              </div>
            </fieldset>
          )}
          {s.stage === 1 && (
            <div>
              <h2 className="text-2xl">How big is it?</h2>
              <p className="mt-2 text-mute">Round freely. The right order of magnitude is what counts. You can write 12k or 1.5 million. {s.locked ? "These are locked, because the design step shows the real traffic." : "They lock when you open the design step, which gives the traffic away."}</p>
              <div className="mt-6 space-y-6">
                {q.estimates.map((e, k) => {
                  const v = parseAmount(s.estimates[k]);
                  return (
                    <div key={e.ask}>
                      <label htmlFor={`est-${k}`} className="font-medium">{e.ask}</label>
                      <div className="mt-1.5 flex items-center gap-3"><input id={`est-${k}`} className="field num !w-44" autoComplete="off" readOnly={s.locked} value={s.estimates[k]} onChange={(ev) => setS({ ...s, estimates: s.estimates.map((x, j) => (j === k ? ev.target.value : x)) })} /><span className="text-mute">{e.unit}</span></div>
                      {s.estimates[k].trim() !== "" && <p className={`num mt-1.5 text-sm ${v === null ? "text-fail" : "text-mute"}`}>{v === null ? "Write a number, such as 12k" : `Read as ${v.toLocaleString("en-US")} ${e.unit}`}</p>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {s.stage === 2 && (
            <div>
              <h2 className="text-2xl">Draw it</h2>
              <p className="mt-2 text-mute">The playground opens with your users and the real traffic. Everything you draw is kept.</p>
              <ul className="num mt-5 list-disc space-y-1.5 pl-5 marker:text-mute">
                <li>{compact(q.traffic.rps)} requests a second, {Math.round(q.traffic.read * 100)}% of them reads{q.traffic.static > 0 && `, ${Math.round(q.traffic.static * 100)}% of those for files`}</li>
                <li>Under 1% errors, and the slowest 1% under {q.goal.maxP99} ms</li>
                <li>Up to ${q.goal.maxCost.toLocaleString("en-US")} a month</li>
                <li>Parts will be taken down when it’s marked</li>
              </ul>
              <Link className="btn btn-main mt-6" href={`/playground?interview=${slug}`}>{s.graph ? "Change my design" : "Open the playground"}</Link>
              {s.graph && <div className="mt-7 rounded-xl bg-panel p-5"><Drawing graph={s.graph} q={q} /></div>}
            </div>
          )}
          {s.stage === 3 && (
            <div className="space-y-9">
              {q.decisions.map((d, k) => (
                <fieldset key={d.ask}>
                  <legend className="text-xl font-semibold tracking-tight">{d.ask}</legend>
                  <div className="mt-3 space-y-2">
                    {d.options.map((o, j) => <label key={o} className={`flex min-h-12 cursor-pointer items-center gap-4 rounded-lg px-4 py-2.5 ${s.decisions[k] === j ? "bg-raised shadow-[inset_0_0_0_2px_var(--ink)]" : "bg-panel"}`}><input type="radio" name={`d-${k}`} className="size-5 shrink-0 accent-(--ink)" checked={s.decisions[k] === j} onChange={() => setS({ ...s, decisions: s.decisions.map((x, i) => (i === k ? j : x)) })} />{o}</label>)}
                  </div>
                </fieldset>
              ))}
            </div>
          )}
          <div className="mt-9 flex flex-wrap items-center gap-3">
            {s.stage < 3 ? <button className={`btn ${s.stage === 2 && !s.graph ? "btn-soft" : "btn-main"}`} onClick={() => go(s.stage + 1)}>Next: {STAGES[s.stage + 1].toLowerCase()}</button> : <button className="btn btn-main" onClick={finish}>Finish and see my score</button>}
            {s.stage === 3 && skipped.length > 0 && <p className="text-[15px] text-load-ink">Not finished yet: {skipped.join(", ").toLowerCase()}</p>}
          </div>
        </section>
        <aside className="self-start rounded-xl bg-panel p-6 lg:sticky lg:top-40">
          <h2 className="text-lg">The interviewer tells you</h2>
          <ul className="num mt-3 list-disc space-y-1.5 pl-5 text-[15px] marker:text-mute">{q.facts.map((f) => <li key={f}>{f}</li>)}</ul>
          <button className="link mt-6 min-h-9 text-[15px] text-mute" onClick={() => setS(null)}>Give up and start again</button>
        </aside>
      </div>
    </div>
  );
}

function Drawing({ graph, q }: { graph: Graph; q: Question }) {
  const g = clean({ graph, traffic: q.traffic })?.graph;
  return g ? <Diagram graph={tidy(repaired(g))} sim={settle(repaired(g), q.traffic, 20)} /> : null;
}

const Mark = ({ ok, half }: { ok: boolean; half?: boolean }) => <span className={`w-5 shrink-0 font-semibold ${ok ? "text-good" : half ? "text-load-ink" : "text-fail"}`}><span aria-hidden>{ok ? "✓" : half ? "½" : "✕"}</span><span className="sr-only">{ok ? "Right: " : half ? "Partly right: " : "Wrong: "}</span></span>;

function Part({ title, got, of, children }: { title: string; got: number; of: number; children: ReactNode }) {
  return (
    <section className="grid gap-x-12 gap-y-4 border-t-2 border-ink pt-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.6fr)]">
      <div><h3 className="text-2xl">{title}</h3><p className="num mt-1 text-mute">{got} of {of}</p></div>
      <div className="min-w-0 space-y-4">{children}</div>
    </section>
  );
}

function Result({ q, s, lessons, onAgain }: { q: Question; s: Session; lessons: Record<string, string>; onAgain: () => void }) {
  const { score: m, verdict, late } = s.result!;
  const missed = [...new Set(q.decisions.filter((d, k) => s.decisions[k] !== d.right).map((d) => d.lesson))];
  return (
    <div className="space-y-14">
      <div className="border-t-2 border-ink pt-7">
        <h2 className="flex flex-wrap items-baseline gap-x-5"><span className="num text-[clamp(64px,10vw,112px)] leading-none tracking-[-0.04em]">{m.total}</span><span className="text-3xl">{verdictFor(m.total)}</span></h2>
        <p className="mt-4 max-w-[60ch] text-mute">Out of 100{late ? ", finished after time was up" : ""}. This marks your thinking against known good answers and a simulation. It can’t hear you explain yourself, which counts for just as much in a real interview.</p>
        <div className="mt-6 flex flex-wrap gap-2"><button className="btn btn-main" onClick={onAgain}>Try it again</button><Link className="btn btn-soft" href={`/cases/${q.slug}`}>Read the full answer</Link><Link className="btn btn-soft" href="/practice#interview">Choose another</Link></div>
      </div>

      <Part title="Requirements" got={m.needs} of={WEIGHTS.needs}>
        <ul className="space-y-2">{q.needs.map((x, k) => (x.key || s.needs.includes(k)) && <li key={x.text} className="flex gap-2"><Mark ok={x.key && s.needs.includes(k)} /><span>{x.text}{!x.key && <span className="text-mute">. Nice to have, but it shouldn’t shape the design.</span>}{x.key && !s.needs.includes(k) && <span className="text-mute">. You left this out.</span>}</span></li>)}</ul>
      </Part>

      <Part title="Estimates" got={m.estimates} of={WEIGHTS.estimates}>
        {q.estimates.map((e, k) => {
          const v = parseAmount(s.estimates[k]), c = closeness(v, e.answer);
          return <div key={e.ask} className="flex gap-2"><Mark ok={c === 1} half={c === 0.5} /><div><p className="num font-medium">{e.ask}: about {e.answer.toLocaleString("en-US")} {e.unit}</p><p className="num text-mute">You said {v === null ? "nothing" : v.toLocaleString("en-US")}. {e.working}</p></div></div>;
        })}
      </Part>

      <Part title="Design" got={m.design} of={WEIGHTS.design}>
        {s.graph ? <ul className="space-y-2">{verdict.checks.map((c) => <li key={c.label} className="flex gap-2"><Mark ok={c.pass} /><span className="num">{c.label}<span className="text-mute">: {c.actual}</span></span></li>)}</ul> : <p>You didn’t draw a design.</p>}
        {s.graph && <figure className="rounded-xl bg-panel p-5"><figcaption className="mb-4 font-medium">Yours</figcaption><Drawing graph={s.graph} q={q} /></figure>}
        <figure className="rounded-xl bg-panel p-5"><figcaption className="mb-4 font-medium">One that passes everything</figcaption><Drawing graph={q.solution} q={q} /></figure>
      </Part>

      <Part title="Decisions" got={m.decisions} of={WEIGHTS.decisions}>
        {q.decisions.map((d, k) => <div key={d.ask} className="flex gap-2"><Mark ok={s.decisions[k] === d.right} /><div><p className="font-medium">{d.ask}</p><p>{d.options[d.right]}</p><p className="text-mute">{d.why}</p></div></div>)}
        {missed.length > 0 && <p>Worth reading: {missed.map((l, i) => <span key={l}>{i > 0 && ", "}<Link className="link" href={`/learn/${l}`}>{lessons[l]}</Link></span>)}</p>}
      </Part>

      <section className="grid gap-x-12 gap-y-4 border-t-2 border-ink pt-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.6fr)]">
        <div><h3 className="text-2xl">Out loud</h3><p className="mt-1 text-mute">Not scored</p></div>
        <div><p>Say your answer to each of these, as if someone were across the table. If you get stuck, the case study helps.</p><ul className="mt-3 list-disc space-y-1.5 pl-5 marker:text-mute">{q.say.map((x) => <li key={x}>{x}</li>)}</ul></div>
      </section>
    </div>
  );
}
