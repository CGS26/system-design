"use client";
import { useState } from "react";
import { Bar, Big, Choice, Panel } from "./ui";
import { Slider } from "../playground/inspector";
import { CHECKS, chainOf, promptSizes, type CheckKind, type Keeping } from "@/lib/sim/agents";
import { compact } from "@/lib/format";

/** One column for each step, so the shape of the whole task is visible at once. */
function Columns({ values, max, label, tone }: { values: number[]; max: number; label: string; tone: (v: number) => string }) {
  return (
    <div role="img" aria-label={label} className="flex h-44 items-end gap-px border-b border-line sm:gap-0.5">
      {values.map((v, i) => <span key={i} className="min-w-0 grow rounded-t-sm" style={{ height: `${Math.max(1, (v / max) * 100)}%`, background: `var(--${tone(v)})` }} />)}
    </div>
  );
}
const oneIn = (p: number) => (p > 0.995 ? "Nearly every task comes back right." : p < 0.02 ? "Almost no task comes back right." : p >= 0.5 ? `About ${Math.max(1, Math.round((1 - p) * 100))} in every 100 tasks are wrong somewhere.` : `Only about ${Math.round(p * 100)} in every 100 tasks are right all the way through.`);
const share = (p: number) => (p > 0.995 ? "Over 99%" : p < 0.01 ? "Under 1%" : `${Math.round(p * 100)}%`);

export function AccuracyLab() {
  const [steps, setSteps] = useState(20);
  const [right, setRight] = useState(95);
  const [check, setCheck] = useState<CheckKind>("none");
  const chain = chainOf(steps, right / 100, check), end = chain[steps - 1];
  return (
    <Panel
      stage={
        <>
          <Big note={oneIn(end)}>{share(end)}</Big>
          <Columns values={chain} max={1} label={`The chance of being right falls from ${share(chain[0])} after the first step to ${share(end)} after step ${steps}.`} tone={(v) => (v < 0.5 ? "fail" : v < 0.8 ? "load" : "ink")} />
          <p className="num mt-1.5 flex justify-between text-sm text-mute"><span>Step 1</span><span>Step {steps}</span></p>
          <h3 className="mb-2 mt-7 text-lg">The same task, checked four ways</h3>
          <div className="space-y-1.5">{(Object.keys(CHECKS) as CheckKind[]).map((k) => { const p = chainOf(steps, right / 100, k)[steps - 1]; return <Bar key={k} label={CHECKS[k].name} value={p} text={share(p)} tone={k === check ? "ink" : "mute"} />; })}</div>
        </>
      }
      controls={
        <>
          <Slider label="Steps in the task" value={steps} min={1} max={50} step={1} text={`${steps}`} onChange={setSteps} />
          <Slider label="Right at each step" value={right} min={80} max={99.9} step={0.1} text={`${right.toFixed(1)}%`} onChange={setRight} />
          <Choice label="What checks each step" value={check} options={(Object.keys(CHECKS) as CheckKind[]).map((k) => [k, CHECKS[k].name] as const)} onChange={setCheck} />
          <p className="text-[15px] text-mute">{CHECKS[check].note}{CHECKS[check].extra ? " It adds a model call to every step." : ""}</p>
          <p className="text-[15px] text-mute">Try 50 steps with no check, then find the smallest change that gets back above 80%. The share each check catches is a rounded example. Measure your own.</p>
        </>
      }
    />
  );
}

const KEEP: Record<Keeping, [string, string]> = {
  all: ["Everything", "Each step sends the whole history again, so the total grows with the square of the length."],
  summary: ["A summary", "When the history passes 20,000 tokens, a short summary replaces it. The saw-tooth is the price of remembering, and detail is lost at each drop."],
  notes: ["Notes", "The agent writes findings to a file and sends only the plan and its latest steps. Each call stays the same size."],
};
export function ContextLab() {
  const [steps, setSteps] = useState(30);
  const [per, setPer] = useState(2);
  const [keep, setKeep] = useState<Keeping>("all");
  const sum = (k: Keeping) => promptSizes(steps, per, k).reduce((a, b) => a + b, 0) * 1000;
  const sizes = promptSizes(steps, per, keep), most = Math.max(...promptSizes(steps, per, "all")), worst = sum("all");
  return (
    <Panel
      stage={
        <>
          <Big note={`tokens sent to finish one task of ${steps} steps. The last call alone sends ${compact(sizes[steps - 1] * 1000)}.`}>{compact(sum(keep))}</Big>
          <Columns values={sizes} max={most} label={`Tokens sent at each step, from ${compact(sizes[0] * 1000)} at the first to ${compact(sizes[steps - 1] * 1000)} at the last.`} tone={(v) => (v > 60 ? "fail" : v > 30 ? "load" : "ink")} />
          <p className="num mt-1.5 flex justify-between text-sm text-mute"><span>Step 1</span><span>Step {steps}</span></p>
          <h3 className="mb-2 mt-7 text-lg">Tokens for the whole task</h3>
          <div className="space-y-1.5">{(Object.keys(KEEP) as Keeping[]).map((k) => <Bar key={k} label={KEEP[k][0]} value={sum(k)} max={worst} text={compact(sum(k))} tone={k === keep ? "ink" : "mute"} />)}</div>
        </>
      }
      controls={
        <>
          <Choice label="What each step sends" value={keep} options={(Object.keys(KEEP) as Keeping[]).map((k) => [k, KEEP[k][0]] as const)} onChange={setKeep} />
          <p className="text-[15px] text-mute">{KEEP[keep][1]}</p>
          <Slider label="Steps in the task" value={steps} min={2} max={60} step={1} text={`${steps}`} onChange={setSteps} />
          <Slider label="Each step adds" value={per} min={0.5} max={5} step={0.5} text={`${compact(per * 1000)} tokens`} onChange={setPer} />
          <p className="text-[15px] text-mute">Double the steps and watch the total for “Everything”. Then do the same with “Notes”.</p>
        </>
      }
    />
  );
}
