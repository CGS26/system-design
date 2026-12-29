"use client";
import Link from "next/link";
import { useState } from "react";
import { Clock } from "../interview/clock";
import type { Session } from "../interview/session";
import { CHALLENGES, groupOf, type Challenge, type Verdict } from "@/lib/sim/challenges";
import { pct, span, usd } from "@/lib/format";
import type { Kind } from "@/lib/sim/types";

export function InterviewBrief({ challenge, interview, session, onUse }: { challenge: Challenge; interview: string; session: Session | null; onUse: () => void }) {
  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between gap-4"><p className="text-sm text-mute">Mock interview</p>{session && !session.result && <Clock endsAt={session.endsAt} className="text-2xl font-semibold" />}</div>
      <h2 className="!mt-1 text-2xl">{challenge.title}</h2>
      <p>{challenge.brief}</p>
      <Goals challenge={{ ...challenge, goal: { ...challenge.goal, survive: undefined } }} result={null} />
      <p className="text-[15px] text-mute">When it’s marked, parts will be taken down one at a time. Try it yourself with “Break something”.</p>
      {session ? <button className="btn btn-main w-full" onClick={onUse}>{session.result ? "Back to my result" : "Use this design"}</button>
        : <Link className="btn btn-main w-full" href={`/interview/${interview}`}>Start the interview</Link>}
    </div>
  );
}

export function ChallengeBrief({ challenge, result, stale, onCheck, onSolution }: { challenge: Challenge; result: Verdict | null; stale: boolean; onCheck: () => void; onSolution: () => void }) {
  const [hint, setHint] = useState(false);
  const set = CHALLENGES.filter((c) => groupOf(c) === groupOf(challenge));
  const at = set.indexOf(challenge), next = CHALLENGES[CHALLENGES.indexOf(challenge) + 1];
  return (
    <div className="space-y-4">
      <p className="text-sm text-mute">{{ core: "Challenge", real: "Real system", agents: "Agent problem" }[groupOf(challenge)]} {at + 1} of {set.length}, {challenge.level.toLowerCase()}</p>
      <h2 className="!mt-1 text-2xl">{challenge.title}</h2>
      <p>{challenge.brief}</p>
      <Goals challenge={challenge} result={result} />
      <button className="btn btn-main w-full" onClick={onCheck}>Test my design</button>
      {stale && <p className="text-sm text-mute">The design has changed since the last test.</p>}
      {result?.pass && (
        <p className="font-medium text-good">Solved. {next ? <Link className="link" href={`/playground?challenge=${next.id}`}>Next: {next.title}</Link> : <Link className="link" href="/cases">That was the last one. Try a case study.</Link>}</p>
      )}
      <div className="flex flex-wrap gap-x-4 text-[15px]">
        <button className="link min-h-9" onClick={() => setHint((h) => !h)} aria-expanded={hint}>{hint ? "Hide hint" : "Show a hint"}</button>
        <Link className="link flex min-h-9 items-center" href={`/learn/${challenge.lesson}`}>Read the lesson</Link>
        <button className="link min-h-9" onClick={onSolution}>Show one solution</button>
      </div>
      {hint && <p className="rounded-lg bg-raised p-4 text-[15px]">{challenge.hint}</p>}
    </div>
  );
}

function Goals({ challenge, result }: { challenge: Challenge; result: Verdict | null }) {
  const { goal } = challenge;
  if (result)
    return (
      <ul className="space-y-1.5 text-[15px]" aria-live="polite">
        {result.checks.map((c) => (
          <li key={c.label} className="flex justify-between gap-3">
            <span className="flex gap-2"><span aria-hidden className={c.pass ? "text-good" : "text-fail"}>{c.pass ? "✓" : "✕"}</span>{c.label}</span>
            <span className={`num text-right font-medium ${c.pass ? "" : "text-fail"}`}><span className="sr-only">{c.pass ? "Passed: " : "Failed: "}</span>{c.actual}</span>
          </li>
        ))}
      </ul>
    );
  const names: Partial<Record<Kind, string>> = { db: "database", service: "app server group", cache: "cache", cdn: "CDN", socket: "realtime gateway" };
  return (
    <ul className="num list-disc space-y-1 pl-5 text-[15px] marker:text-mute">
      <li>Errors under {pct(goal.maxError)}</li>
      <li>Slowest 1% under {goal.maxP99} ms</li>
      <li>Up to {usd(goal.maxCost)} a month</li>
      {goal.agent && <li>At least {pct(goal.agent.correct)} of tasks correct, and under 1% lost</li>}
      {goal.agent?.harm !== undefined && <li>Harmful actions under {pct(goal.agent.harm)}</li>}
      {goal.agent?.seconds !== undefined && <li>A task takes under {span(goal.agent.seconds)}</li>}
      {goal.maxThrottled !== undefined && <li>Reject under {pct(goal.maxThrottled)} of requests</li>}
      {goal.regions && <li>Survive losing any region</li>}
      {goal.survive && <li>Survive losing any {goal.survive.map((k) => names[k]).join(" or ")}</li>}
      {goal.durable && <li>Confirm a write only once two machines have it</li>}
      {challenge.drills?.map((d) => <li key={d.name}>Cope when: {d.name.charAt(0).toLowerCase() + d.name.slice(1)}</li>)}
    </ul>
  );
}
