"use client";
import Link from "next/link";
import { useId } from "react";
import { Glyph } from "../glyph";
import { Icon } from "./icons";
import { statusText } from "../diagram";
import { GLOBAL, KINDS, SHARED, baseOf, capOf, edgeProblem, nodeCapacity, nodeCost, priceOf, shareOf, stepsOf } from "@/lib/sim/kinds";
import { JUNK_LEAK } from "@/lib/sim/engine";
import { EASY } from "@/lib/sim/agents";
import { worldOf } from "@/lib/sim/world";
import { NumberField } from "./number-field";
import { compact, few, ms, pct, span, usd } from "@/lib/format";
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
  /** Opens the list of regions. */
  onRegions: () => void;
  onClose: () => void;
}

export function Inspector({ node, graph, sim, onChange, onConnect, onDuplicate, onDelete, given, graded, onRegions, onClose }: Props) {
  const spec = KINDS[node.kind];
  const st = sim.nodes[node.id];
  const options = graph.nodes.filter((n) => !edgeProblem(graph, node.id, n.id));
  const crowd = graph.nodes.reduce((a, n) => a + (n.kind === "client" ? n.users ?? 1 : 0), 0);
  const id = useId();
  const store = node.kind === "db" || node.kind === "replica";
  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center gap-2.5">
          <Glyph kind={node.kind} size={24} />
          <input aria-label="Name" title="Click to rename" className="-ml-1.5 min-h-10 min-w-0 grow rounded-md bg-transparent px-1.5 text-xl font-semibold tracking-tight hover:bg-raised focus:bg-raised" maxLength={14} value={node.label ?? node.id} onChange={(e) => onChange({ label: e.target.value })} />
          <button aria-label="Close" title="Close" onClick={onClose} className="-mr-2 grid size-10 shrink-0 place-items-center rounded-md text-mute hover:text-ink"><Icon name="close" size={16} /></button>
        </div>
        <p className="mt-1.5 text-[15px] text-mute"><span className="font-medium text-ink">{spec.name}.</span> {spec.about} <Link className="link text-ink" href={`/learn/${spec.lesson}`}>Read the lesson</Link></p>
      </div>

      {node.kind !== "client" && (
        <dl className="num grid grid-cols-2 gap-y-2 text-[15px]">
          <dt className="text-mute">Now</dt><dd className="text-right font-medium">{statusText(node, st)}</dd>
          {st?.agent && !node.dead && <>
            <dt className="text-mute">Correct</dt><dd className="text-right font-medium">{pct(st.agent.correct)}</dd>
            <dt className="text-mute">One task takes</dt><dd className="text-right font-medium">{span(st.agent.seconds)}</dd>
            <dt className="text-mute">Model calls / tokens</dt><dd className="text-right font-medium">{Math.round(st.agent.calls)} / {compact(st.agent.tokens)}</dd>
          </>}
          {node.kind !== "agent" && <><dt className="text-mute">Typical / slowest 1%</dt><dd className="text-right font-medium">{node.dead ? "No reply" : `${ms(st?.p50 ?? 0)} / ${ms(st?.p99 ?? 0)}`}</dd></>}
          <dt className="text-mute">Capacity</dt><dd className="text-right font-medium">{node.kind === "human" ? `${compact(nodeCapacity({ ...node, dead: false }) * 3600)}/hour` : `${few(nodeCapacity({ ...node, dead: false }, node.kind === "fn" ? node.instances : st?.instances))}${node.kind === "agent" ? " tasks" : ""}/s`}</dd>
          <dt className="text-mute">Cost a month</dt><dd className="text-right font-medium">{usd(nodeCost(node, st))}</dd>
        </dl>
      )}

      {spec.max > 1 && <Stepper label={node.kind === "fn" ? "Most copies at once" : node.kind === "nosql" ? "Nodes" : node.kind === "stream" ? "Brokers" : node.kind === "human" ? "People" : node.autoscale ? "Minimum instances" : "Instances"} value={node.instances} min={1} max={spec.max} onChange={(instances) => onChange({ instances })} />}
      {(node.autoscale || node.kind === "fn") && st && <p className="num -mt-3 text-sm text-mute">Running {st.instances} right now</p>}
      {(node.kind === "service" || node.kind === "worker" || node.kind === "agent") && (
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
      {node.kind === "agent" && (
        <>
          {!given && <Slider label="Steps a task needs" value={stepsOf(node)} min={1} max={40} step={1} text={`${stepsOf(node)}`} onChange={(steps) => onChange({ steps })} />}
          <Slider label="Stop after" value={node.maxSteps ?? 101} min={2} max={101} step={1} text={node.maxSteps ? `${node.maxSteps} steps` : "No limit"} onChange={(v) => onChange({ maxSteps: v > 100 ? undefined : v })} />
          <Check label="Check its own work" note="A second look at each step. Finds about two mistakes in three, for 30% more model calls." on={node.check} onChange={(check) => onChange({ check: check || undefined })} />
          <Check label="Save progress after each step" note="A failed call is tried again from there, and work waits when something is down or full. Without it, one failure loses the task." on={node.resume} onChange={(resume) => onChange({ resume: resume || undefined })} />
          {!given && graph.edges.some((e) => e.from === node.id && ["agent", "queue"].includes(graph.nodes.find((x) => x.id === e.to)!.kind)) && <Slider label="Parts it hands on" value={node.fanout ?? 1} min={1} max={20} step={1} text={`${node.fanout ?? 1} for each task`} onChange={(fanout) => onChange({ fanout })} />}
        </>
      )}
      {node.kind === "model" && <Pick label="Model" value={node.tier ?? "large"} options={[["large", "Large"], ["small", "Small and quick"]]} onChange={(t) => onChange({ tier: t === "small" ? "small" : undefined })} />}
      {node.kind === "tools" && <Check label="Can only look things up" note="Read-only tools can’t do damage, whatever the agent decides." on={node.readonly} onChange={(readonly) => onChange({ readonly: readonly || undefined })} />}
      {node.kind === "router" && <><Slider label="Steps sent to small models" value={node.easy ?? EASY} text={pct(node.easy ?? EASY)} onChange={(easy) => onChange({ easy })} /><p className="-mt-3 text-sm text-mute">About {pct(EASY)} are easy. Beyond that, hard steps go to a model that gets more of them wrong.</p></>}
      {given && <p className="rounded-lg bg-raised p-3 text-sm">This is part of the brief, so what it needs is fixed.</p>}
      {!given && SHARED.includes(node.kind) && graph.edges.some((e) => e.to === node.id && (node.kind === "human" || ["service", "fn", "worker"].includes(graph.nodes.find((x) => x.id === e.from)!.kind))) && <Slider label={node.kind === "human" ? "Tasks a person sees" : node.kind === "agent" ? "Writes that start a task" : node.kind === "external" ? "Writes that need it" : "Reads that need it"} value={shareOf(node)} text={pct(shareOf(node))} onChange={(share) => onChange({ share })} />}
      {!given && node.kind === "worker" && <Slider label="Fan-out" value={Math.log10(node.fanout ?? 1)} max={3} step={0.05} text={`1 in, ${Math.round(node.fanout ?? 1)} out`} onChange={(v) => onChange({ fanout: Math.round(10 ** v) })} />}
      {!given && node.kind === "scheduler" && <Slider label="Jobs a second in a batch" value={node.rate ?? 1000} min={100} max={20_000} step={100} text={compact(node.rate ?? 1000)} onChange={(rate) => onChange({ rate })} />}
      {node.kind === "client" && !graded && crowd > (node.users ?? 1) && <Slider label="Share of the traffic" value={node.users ?? 1} min={1} max={20} step={1} text={pct((node.users ?? 1) / crowd)} onChange={(users) => onChange({ users })} />}
      {node.kind === "waf" && !graded && <Slider label="Junk it misses" value={node.leak ?? JUNK_LEAK} max={0.5} text={pct(node.leak ?? JUNK_LEAK)} onChange={(leak) => onChange({ leak })} />}
      {!graded && node.kind === "scheduler" && (
        <>
          <Slider label="A batch starts every" value={node.every ?? 20} min={5} max={120} step={5} text={`${node.every ?? 20} s`} onChange={(every) => onChange({ every })} />
          <Slider label="Each batch lasts" value={node.lasts ?? 5} min={1} max={60} step={1} text={`${node.lasts ?? 5} s`} onChange={(lasts) => onChange({ lasts })} />
        </>
      )}
      <details className="group border-t border-line">
        <summary className="flex min-h-12 list-none items-center justify-between text-[15px] font-medium [&::-webkit-details-marker]:hidden">More settings<span aria-hidden className="text-lg text-mute group-open:rotate-45">+</span></summary>
        <div className="space-y-5 pb-4 pt-1">
      {["service", "worker", "db", "replica", "nosql", "search", "model", "vector"].includes(node.kind) && (
        <Slider label="Give up waiting after" value={node.wait ?? 1} min={0.1} max={5} step={0.1} text={`${node.wait ?? 1} s`} onChange={(wait) => onChange({ wait })} />
      )}
      {!given && !GLOBAL.includes(node.kind) && (
        <div>
          <div className="flex items-baseline justify-between"><label htmlFor={`${id}-region`} className="text-[15px]">Region</label>{!graded && <button className="link min-h-8 text-sm" onClick={onRegions}>Edit regions</button>}</div>
          <select id={`${id}-region`} className="field mt-1" value={node.region ?? 0} onChange={(e) => onChange({ region: +e.target.value || undefined })}>
            {worldOf(graph).regions.map((r, i) => <option key={i} value={i}>{r}</option>)}
          </select>
        </div>
      )}
      {!graded && node.kind !== "client" && node.kind !== "scheduler" && (
        <fieldset key={node.id} className="space-y-2">
          <legend className="text-[15px] font-medium">Figures for one instance</legend>
          <p className="text-sm text-mute">Use numbers from your own system or a price list.</p>
          <NumberField label={node.kind === "agent" ? "Steps a second" : "Requests a second"} unit="/s" min={node.kind === "human" ? 0.001 : 1} max={1_000_000} value={capOf(node)} onChange={(cap) => onChange({ cap })} />
          <NumberField label="Time for each" unit="ms" min={0.1} max={node.kind === "human" ? 3_600_000 : 10_000} value={baseOf(node)} onChange={(base) => onChange({ base })} />
          <NumberField label={node.kind === "fn" ? "Cost a month per request/s" : "Cost a month"} unit="$" min={0} max={100_000} value={priceOf(node)} onChange={(price) => onChange({ price })} />
          {(node.cap ?? node.base ?? node.price) !== undefined && <button className="link min-h-9 text-[15px]" onClick={() => onChange({ cap: undefined, base: undefined, price: undefined })}>Use the standard figures</button>}
        </fieldset>
      )}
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
        </div>
      </details>
      {(node.kind !== "client" || graph.nodes.filter((n) => n.kind === "client").length > 1) && (
        <div className="grid grid-cols-2 gap-2">
          {node.kind !== "client" && <button className="btn btn-soft col-span-2" onClick={() => onChange({ dead: !node.dead })}>{node.dead ? "Bring back up" : "Take down"}</button>}
          <button className="btn btn-soft" onClick={onDuplicate}>Duplicate</button>
          <button className="btn btn-soft text-fail" onClick={onDelete}>Delete</button>
        </div>
      )}
    </div>
  );
}
