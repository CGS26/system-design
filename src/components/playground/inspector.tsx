"use client";
import Link from "next/link";
import { useId } from "react";
import { Glyph } from "../glyph";
import { statusText } from "../diagram";
import { GLOBAL, KINDS, REGIONS, SHARED, edgeProblem, nodeCapacity, nodeCost, shareOf } from "@/lib/sim/kinds";
import { compact, ms, pct, usd } from "@/lib/format";
import type { CacheMode, Graph, SimNode, SimState } from "@/lib/sim/types";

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

function Pick<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="text-[15px]">{label}</legend>
      <div className="mt-1 flex gap-1 rounded-lg bg-sunk p-1">
        {options.map(([v, text]) => <button key={v} aria-pressed={v === value} onClick={() => onChange(v)} className={`min-h-9 grow rounded-md text-sm ${v === value ? "bg-raised font-semibold" : "text-mute hover:text-ink"}`}>{text}</button>)}
      </div>
    </fieldset>
  );
}

function Check({ label, note, on, onChange }: { label: string; note: string; on?: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="block text-[15px]">
      <span className="flex min-h-9 items-center justify-between gap-3">{label}<input type="checkbox" className="size-5 shrink-0 accent-(--ink)" checked={Boolean(on)} onChange={(e) => onChange(e.target.checked)} /></span>
      <span className="block text-sm text-mute">{note}</span>
    </label>
  );
}

interface Props {
  node: SimNode; graph: Graph; sim: SimState;
  onChange: (patch: Partial<SimNode>) => void;
  onConnect: (to: string) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  /** Part of a challenge's brief, so its settings are fixed. */
  given?: boolean;
  /** In a challenge, some numbers are earned by design and can't be dialled in. */
  graded?: boolean;
}

export function Inspector({ node, graph, sim, onChange, onConnect, onDuplicate, onDelete, given, graded }: Props) {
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
      <p className="text-[15px] text-mute">{spec.about} <Link className="link text-ink" href={`/learn/${spec.lesson}`}>Read the lesson</Link></p>

      {node.kind !== "client" && (
        <dl className="num grid grid-cols-2 gap-y-2 text-[15px]">
          <dt className="text-mute">Now</dt><dd className="text-right font-medium">{statusText(node, st)}</dd>
          <dt className="text-mute">Typical / slowest 1%</dt><dd className="text-right font-medium">{node.dead ? "No reply" : `${ms(st?.p50 ?? 0)} / ${ms(st?.p99 ?? 0)}`}</dd>
          <dt className="text-mute">Capacity</dt><dd className="text-right font-medium">{compact(nodeCapacity({ ...node, dead: false }, node.kind === "fn" ? node.instances : st?.instances))}/s</dd>
          <dt className="text-mute">Cost a month</dt><dd className="text-right font-medium">{usd(nodeCost(node, st))}</dd>
        </dl>
      )}

      <div>
        <label htmlFor={`${id}-name`} className="text-[15px]">Name</label>
        <input id={`${id}-name`} className="field mt-1" maxLength={14} value={node.label ?? node.id} onChange={(e) => onChange({ label: e.target.value })} />
      </div>
      {spec.max > 1 && <Stepper label={node.kind === "fn" ? "Most copies at once" : node.kind === "nosql" ? "Nodes" : node.kind === "stream" ? "Brokers" : node.autoscale ? "Minimum instances" : "Instances"} value={node.instances} min={1} max={spec.max} onChange={(instances) => onChange({ instances })} />}
      {(node.autoscale || node.kind === "fn") && st && <p className="num -mt-3 text-sm text-mute">Running {st.instances} right now</p>}
      {(node.kind === "service" || node.kind === "worker") && (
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
      {node.hit !== undefined && !graded && <Slider label="Hit ratio" value={node.hit} max={0.99} text={pct(node.hit)} onChange={(hit) => onChange({ hit })} />}
      {node.limit !== undefined && <Slider label="Admit at most" value={node.limit} min={500} max={50_000} step={500} text={`${compact(node.limit)}/s`} onChange={(limit) => onChange({ limit })} />}

      {node.kind === "cache" && (
        <div>
          <Pick label="Writes" value={node.mode ?? "aside"} options={[["aside", "Skip it"], ["through", "Through"], ["behind", "Behind"]]} onChange={(mode: CacheMode) => onChange({ mode })} />
          <p className="mt-1.5 text-sm text-mute">{{ aside: "Writes go to the database. The cache fills when something is read.", through: "Each write updates the cache and the database before it's confirmed.", behind: "Writes are confirmed from memory and merged into the database later. A crash loses the latest ones." }[node.mode ?? "aside"]}</p>
        </div>
      )}
      {node.kind === "lb" && <Check label="Favour bigger targets" note="Sends traffic in proportion to capacity instead of evenly." on={node.weighted} onChange={(weighted) => onChange({ weighted })} />}
      {(node.kind === "service" || node.kind === "fn") && <Check label="Circuit breaker" note="Stops calling an outside service, model, search or other service that keeps failing, and answers without it." on={node.breaker} onChange={(breaker) => onChange({ breaker })} />}
      {node.kind === "db" && <Check label="Wait for a replica" note="Confirms a write only once a replica has it. Nothing is lost in a failover, but writes stop if every replica is down." on={node.sync} onChange={(sync) => onChange({ sync })} />}
      {node.kind === "nosql" && <Check label="Majority reads" note="Asks two of three copies, so reads are fresh. Costs twice the work." on={node.quorum} onChange={(quorum) => onChange({ quorum })} />}
      {node.kind === "dns" && (
        <>
          <Check label="Keep later targets in reserve" note="Everyone goes to the first target until it fails." on={node.standby} onChange={(standby) => onChange({ standby })} />
          <Slider label="Answers cached for (TTL)" value={node.ttl ?? 5} min={0} max={30} step={1} text={`${node.ttl ?? 5} s`} onChange={(ttl) => onChange({ ttl })} />
        </>
      )}
      {given && <p className="rounded-lg bg-raised p-3 text-sm">This is part of the brief, so what it needs is fixed.</p>}
      {!given && SHARED.includes(node.kind) && <Slider label={node.kind === "external" ? "Writes that need it" : "Reads that need it"} value={shareOf(node)} text={pct(shareOf(node))} onChange={(share) => onChange({ share })} />}
      {!given && node.kind === "worker" && <Slider label="Fan-out" value={Math.log10(node.fanout ?? 1)} max={3} step={0.05} text={`1 in, ${Math.round(node.fanout ?? 1)} out`} onChange={(v) => onChange({ fanout: Math.round(10 ** v) })} />}
      {!given && node.kind === "scheduler" && <Slider label="Jobs a second in a batch" value={node.rate ?? 1000} min={100} max={20_000} step={100} text={compact(node.rate ?? 1000)} onChange={(rate) => onChange({ rate })} />}
      {["service", "worker", "db", "replica", "nosql", "search", "model", "vector"].includes(node.kind) && (
        <Slider label="Give up waiting after" value={node.wait ?? 1} min={0.1} max={5} step={0.1} text={`${node.wait ?? 1} s`} onChange={(wait) => onChange({ wait })} />
      )}
      {!given && !GLOBAL.includes(node.kind) && <Pick label="Region" value={String(node.region ?? 0)} options={REGIONS.map((r, i) => [String(i), r] as const)} onChange={(r) => onChange({ region: +r || undefined })} />}
      {!given && node.kind !== "client" && node.kind !== "scheduler" && <Slider label="Slowdown" value={node.slow ?? 1} min={1} max={20} step={1} text={(node.slow ?? 1) > 1 ? `${node.slow}×` : "None"} onChange={(slow) => onChange({ slow: slow > 1 ? slow : undefined })} />}

      {options.length > 0 && (
        <div>
          <label htmlFor={`${id}-to`} className="text-[15px]">Connect to</label>
          <select id={`${id}-to`} className="field mt-1" value="" onChange={(e) => e.target.value && onConnect(e.target.value)}>
            <option value="">Choose a component</option>
            {options.map((n) => <option key={n.id} value={n.id}>{n.label ?? n.id}</option>)}
          </select>
        </div>
      )}
      {(node.kind !== "client" || graph.nodes.filter((n) => n.kind === "client").length > 1) && (
        <div className="grid grid-cols-2 gap-2">
          {node.kind !== "client" && <button className="btn btn-main col-span-2" onClick={() => onChange({ dead: !node.dead })}>{node.dead ? "Bring back up" : "Take down"}</button>}
          <button className="btn btn-soft" onClick={onDuplicate}>Duplicate</button>
          <button className="btn btn-soft text-fail" onClick={onDelete}>Delete</button>
        </div>
      )}
    </div>
  );
}
