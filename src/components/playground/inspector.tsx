"use client";
import Link from "next/link";
import { useId } from "react";
import { Glyph } from "../glyph";
import { statusText } from "../diagram";
import { KINDS, edgeProblem } from "@/lib/sim/kinds";
import { compact, ms, pct, usd } from "@/lib/format";
import type { Graph, SimNode, SimState } from "@/lib/sim/types";

const LESSON: Partial<Record<SimNode["kind"], string>> = {
  cdn: "cdn", lb: "load-balancing", gateway: "rate-limiting", service: "scaling", cache: "caching", db: "choosing-a-database",
  replica: "replication", queue: "queues", worker: "queues", blob: "cdn", search: "indexing",
};

export function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const id = useId();
  const set = (v: number) => onChange(Math.min(max, Math.max(min, Math.round(v) || min)));
  return (
    <div className="flex items-center justify-between gap-3">
      <label htmlFor={id} className="text-[15px]">{label}</label>
      <div className="flex overflow-hidden rounded-lg bg-raised shadow-[inset_0_0_0_1px_var(--line)]">
        <button className="size-11" aria-label={`Fewer: ${label}`} disabled={value <= min} onClick={() => set(value - 1)}>−</button>
        <input id={id} className="num w-12 bg-transparent text-center" inputMode="numeric" value={value} onChange={(e) => set(+e.target.value.replace(/\D/g, ""))} />
        <button className="size-11" aria-label={`More: ${label}`} disabled={value >= max} onClick={() => set(value + 1)}>+</button>
      </div>
    </div>
  );
}

export function Slider({ label, value, text, min = 0, max = 1, step = 0.01, onChange }: { label: string; value: number; text: string; min?: number; max?: number; step?: number; onChange: (v: number) => void }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="flex justify-between text-[15px]"><span>{label}</span><span className="num font-medium">{text}</span></label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={text} onChange={(e) => onChange(+e.target.value)} className="h-9 w-full accent-(--ink)" />
    </div>
  );
}

interface Props {
  node: SimNode; graph: Graph; sim: SimState;
  onChange: (patch: Partial<SimNode>) => void;
  onConnect: (to: string) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

export function Inspector({ node, graph, sim, onChange, onConnect, onDuplicate, onDelete }: Props) {
  const spec = KINDS[node.kind];
  const st = sim.nodes[node.id];
  const options = graph.nodes.filter((n) => !edgeProblem(graph, node.id, n.id));
  const id = useId();
  const store = node.kind === "db" || node.kind === "replica";
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2.5">
        <Glyph kind={node.kind} size={24} />
        <h2 className="text-xl">{spec.name}</h2>
      </div>
      <p className="text-[15px] text-mute">{spec.about}{LESSON[node.kind] && <> <Link className="link text-ink" href={`/learn/${LESSON[node.kind]}`}>Read the lesson</Link></>}</p>

      {node.kind !== "client" && (
        <dl className="num grid grid-cols-2 gap-y-2 text-[15px]">
          <dt className="text-mute">Now</dt><dd className="text-right font-medium">{statusText(node, st)}</dd>
          <dt className="text-mute">Typical / slowest 1%</dt><dd className="text-right font-medium">{node.dead ? "No reply" : `${ms(st?.p50 ?? 0)} / ${ms(st?.p99 ?? 0)}`}</dd>
          <dt className="text-mute">Capacity</dt><dd className="text-right font-medium">{compact(spec.capacity * (st?.instances ?? node.instances) * (node.size ?? 1))}/s</dd>
          <dt className="text-mute">Cost a month</dt><dd className="text-right font-medium">{usd(spec.cost * (st?.instances ?? node.instances) * (node.size ?? 1))}</dd>
        </dl>
      )}

      <div>
        <label htmlFor={`${id}-name`} className="text-[15px]">Name</label>
        <input id={`${id}-name`} className="field mt-1" maxLength={14} value={node.label ?? node.id} onChange={(e) => onChange({ label: e.target.value })} />
      </div>
      {spec.max > 1 && <Stepper label={node.autoscale ? "Minimum instances" : "Instances"} value={node.instances} min={1} max={spec.max} onChange={(instances) => onChange({ instances })} />}
      {node.autoscale && st && <p className="num -mt-3 text-sm text-mute">Running {st.instances} right now</p>}
      {node.kind === "service" && (
        <label className="flex min-h-11 items-center justify-between text-[15px]">Autoscale<input type="checkbox" className="size-5 accent-(--ink)" checked={Boolean(node.autoscale)} onChange={(e) => onChange({ autoscale: e.target.checked })} /></label>
      )}
      {store && (
        <fieldset>
          <legend className="text-[15px]">Machine size</legend>
          <div className="mt-1 grid grid-cols-4 gap-1 rounded-lg bg-sunk p-1">
            {[1, 2, 4, 8].map((s) => (
              <button key={s} aria-pressed={node.size === s} onClick={() => onChange({ size: s })} className={`min-h-9 rounded-md text-sm ${node.size === s ? "bg-raised font-semibold" : "text-mute"}`}>{s}×</button>
            ))}
          </div>
        </fieldset>
      )}
      {node.hit !== undefined && <Slider label="Hit ratio" value={node.hit} max={0.99} text={pct(node.hit)} onChange={(hit) => onChange({ hit })} />}
      {node.limit !== undefined && <Slider label="Admit at most" value={node.limit} min={500} max={50_000} step={500} text={`${compact(node.limit)}/s`} onChange={(limit) => onChange({ limit })} />}

      {options.length > 0 && (
        <div>
          <label htmlFor={`${id}-to`} className="text-[15px]">Connect to</label>
          <select id={`${id}-to`} className="field mt-1" value="" onChange={(e) => e.target.value && onConnect(e.target.value)}>
            <option value="">Choose a component</option>
            {options.map((n) => <option key={n.id} value={n.id}>{n.label ?? n.id}</option>)}
          </select>
        </div>
      )}
      {node.kind !== "client" && (
        <div className="grid grid-cols-2 gap-2">
          <button className="btn btn-main col-span-2" onClick={() => onChange({ dead: !node.dead })}>{node.dead ? "Bring back up" : "Take down"}</button>
          <button className="btn btn-soft" onClick={onDuplicate}>Duplicate</button>
          <button className="btn btn-soft text-fail" onClick={onDelete}>Delete</button>
        </div>
      )}
    </div>
  );
}
