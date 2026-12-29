"use client";
import { NumberField } from "./number-field";
import { GLOBAL } from "@/lib/sim/kinds";
import { MAX_REGIONS, PLACES, RULES, RULE_RANGE, addRegion, delayOf, nameRegion, pairKey, removeRegion, rulesOf, worldOf } from "@/lib/sim/world";
import type { Graph, Rules, World } from "@/lib/sim/types";

const TIMES: readonly (readonly [keyof Rules, string, string, number])[] = [
  ["scaleAfter", "Autoscaling reacts after", "s", 1],
  ["scaleTarget", "Autoscaling aims for", "%", 100],
  ["coldStart", "A new function starts in", "ms", 1],
  ["cacheWarm", "An empty cache fills in", "s", 1],
  ["breakerSlow", "Breakers give up on calls after", "ms", 1],
  ["breakerWait", "Breakers try again after", "s", 1],
];

/** Regions, the delays between them, and the timings the whole design runs by. */
export function Settings({ graph, onChange, onNote }: { graph: Graph; onChange: (g: Graph) => void; onNote: (s: string) => void }) {
  const world = worldOf(graph), rules = rulesOf(graph);
  const set = (w: World) => onChange({ ...graph, world: w });
  const count = (r: number) => graph.nodes.filter((n) => !GLOBAL.includes(n.kind) && (n.region ?? 0) === r).length;
  const pairs = world.regions.flatMap((_, a) => world.regions.map((_, b) => [a, b] as const).filter(([, b]) => b > a));
  const drop = (r: number) => {
    const moved = count(r), next = removeRegion(graph, r);
    onChange(next);
    onNote(moved ? `Its ${moved} ${moved === 1 ? "part" : "parts"} moved to ${worldOf(next).regions[0]}. Undo brings the region back.` : "Region removed.");
  };
  return (
    <div className="space-y-7">
      <section>
        <h2 className="text-lg">Regions</h2>
        <p className="mt-1 text-sm text-mute">Pick a city or type your own name. Select a component to choose its region.</p>
        <ul className="mt-3 space-y-3">
          {world.regions.map((name, r) => {
            const known = Object.hasOwn(PLACES, name);
            return (
              <li key={r} className="space-y-1.5">
                <div className="flex gap-2">
                  <select aria-label={`Place for region ${r + 1}`} className="field min-w-0" value={known ? name : ""}
                    onChange={(e) => set(nameRegion(world, r, e.target.value || `Region ${r + 1}`))}>
                    <option value="">Custom name</option>
                    {Object.keys(PLACES).map((p) => <option key={p} disabled={p !== name && world.regions.includes(p)}>{p}</option>)}
                  </select>
                  <button className="btn btn-soft btn-sm shrink-0" disabled={world.regions.length < 2} aria-label={`Remove ${name}`} onClick={() => drop(r)}>Remove</button>
                </div>
                {!known && <input aria-label={`Name of region ${r + 1}`} className="field" maxLength={14} value={name} onChange={(e) => set(nameRegion(world, r, e.target.value))} onBlur={() => { if (!name.trim()) set({ ...world, regions: world.regions.map((x, i) => (i === r ? `Region ${r + 1}` : x)) }); }} />}
                <p className="num text-sm text-mute">{count(r)} {count(r) === 1 ? "part" : "parts"} here</p>
              </li>
            );
          })}
        </ul>
        <button className="btn btn-soft mt-3 w-full" disabled={world.regions.length >= MAX_REGIONS} onClick={() => set(addRegion(world))}>{world.regions.length >= MAX_REGIONS ? `${MAX_REGIONS} regions is the most` : "Add a region"}</button>
      </section>
      {pairs.length > 0 && (
        <section>
          <h2 className="text-lg">Round trip between regions</h2>
          <p className="mt-1 text-sm text-mute">Estimated from distance when both are cities. Type over any of them.</p>
          <div className="mt-3 space-y-2">
            {pairs.map(([a, b]) => <NumberField key={`${a}-${b}`} label={`${world.regions[a]} to ${world.regions[b]}`} unit="ms" min={0} max={1000} value={delayOf(world, a, b)} onChange={(v) => set({ ...world, delay: { ...world.delay, [pairKey(a, b)]: v } })} />)}
          </div>
        </section>
      )}
      <section>
        <h2 className="text-lg">Timing</h2>
        <div className="mt-3 space-y-2">
          {TIMES.map(([k, label, unit, by]) => <NumberField key={k} label={label} unit={unit} min={RULE_RANGE[k][0] * by} max={RULE_RANGE[k][1] * by} value={Math.round(rules[k] * by * 100) / 100} onChange={(v) => set({ ...world, rules: { ...world.rules, [k]: v / by } })} />)}
        </div>
        {TIMES.some(([k]) => rules[k] !== RULES[k]) && <button className="link mt-2 min-h-9 text-[15px]" onClick={() => set({ ...world, rules: undefined })}>Use the standard timings</button>}
      </section>
    </div>
  );
}
