"use client";
import Link from "next/link";
import { fixFor, fold } from "@/lib/sim/build";
import type { Finding } from "@/lib/sim/diagnose";
import type { Graph, SimState } from "@/lib/sim/types";

const TONE = { fail: "text-fail", warn: "text-load-ink", good: "text-good" } as const;

/** What's wrong, why, and where possible a button that puts it right. */
export function Advice({ findings, graph, sim, tall, fixable, onFix, onSelect }: { findings: Finding[]; graph: Graph; sim: SimState; tall: boolean; fixable: boolean; onFix: (g: Graph, label: string) => void; onSelect: (id: string) => void }) {
  const list = fold(findings);
  return (
    <ul className="space-y-5">
      {list.slice(0, 3).map((f) => {
        const fix = fixable ? fixFor(graph, f, sim, tall) : null;
        return (
          <li key={f.title.replace(/[\d.,<]+[kMB%]*/g, "#")} className="text-[15px]">
            <p className={`num font-semibold ${TONE[f.level]}`}>{f.title}{f.also > 0 && `, and ${f.also} more like it`}</p>
            <p className="mt-0.5">{f.detail}</p>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
              {fix && <button className="btn btn-main btn-sm" onClick={() => onFix(fix.graph, fix.label)}>{fix.label}</button>}
              {f.node && !fix && f.level !== "good" && <button className="link min-h-9 text-sm" onClick={() => onSelect(f.node!)}>Show me</button>}
              {f.lesson && <Link className="link flex min-h-9 items-center text-sm text-mute" href={`/learn/${f.lesson}`}>{f.level === "good" ? "Read more" : "Why this happens"}</Link>}
            </p>
          </li>
        );
      })}
      {list.length > 3 && <li className="text-sm text-mute">{list.length - 3} smaller {list.length === 4 ? "thing" : "things"} after these.</li>}
    </ul>
  );
}
