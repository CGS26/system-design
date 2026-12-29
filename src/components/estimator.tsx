"use client";
import Link from "next/link";
import { useState } from "react";
import { Slider } from "./playground/inspector";
import { Choice } from "./labs/ui";
import { bytes, compact, fromLog, toLog } from "@/lib/format";
import { encode } from "@/lib/sim/codec";
import { designFor, estimate, SCENARIOS, type Inputs } from "@/lib/estimate";

function LogSlider({ label, value, lo, hi, text, onChange }: { label: string; value: number; lo: number; hi: number; text: string; onChange: (v: number) => void }) {
  return <Slider label={label} step={0.005} value={toLog(value, lo, hi)} text={text} onChange={(p) => onChange(fromLog(p, lo, hi))} />;
}

export function Estimator() {
  const [name, setName] = useState<keyof typeof SCENARIOS>("social");
  const [v, setV] = useState<Inputs>(SCENARIOS.social.inputs);
  const set = (p: Partial<Inputs>) => setV({ ...v, ...p });
  const r = estimate(v);
  const { slices, ...design } = designFor(v);
  const link = `/playground#d=${encode(design)}`;
  const verdict = [
    r.peakWrites > 8_000 ? `${compact(r.peakWrites)} writes a second is more than one primary will take comfortably. Plan to shard.` : `One primary can take ${compact(r.peakWrites)} writes a second. No sharding needed for write load.`,
    r.peakReads > 5_000 ? `${compact(r.peakReads)} reads a second needs a cache or read replicas.` : "One indexed database can serve these reads directly.",
    r.stored > 10e12 ? `${bytes(r.stored)} won't sit happily in one database. Keep large objects in an object store.` : `${bytes(r.stored)} fits on one large machine.`,
    r.egress > 1e9 ? `${bytes(r.egress)} a second leaving your servers is a CDN's job.` : `${bytes(r.egress)} a second of outgoing traffic is fine from your own servers.`,
  ];
  const rows: [string, string, string][] = [
    ["Average requests", `${compact(v.users)} users × ${v.reads + v.writes} actions ÷ 86,400 s`, `${compact(r.average)}/s`],
    ["Peak requests", `average × ${v.peak}`, `${compact(r.peak)}/s`],
    ["Peak reads, writes", `split ${v.reads} to ${v.writes}`, `${compact(r.peakReads)}/s, ${compact(r.peakWrites)}/s`],
    ["New data each day", `${compact(v.users * v.writes)} writes × ${bytes(v.size)}`, bytes(r.perDay)],
    ["Stored after " + (v.years === 1 ? "a year" : `${v.years} years`), `daily data × 365 × ${v.years} × ${v.copies} copies`, bytes(r.stored)],
    ["Outgoing traffic at peak", `peak reads × ${bytes(v.size)}`, `${bytes(r.egress)}/s`],
    ["Cache for the hottest 20%", `a fifth of one day's reads × ${bytes(v.size)}`, bytes(r.cache)],
    ["App servers", "peak ÷ (1,000 each × 60% busy)", r.servers.toLocaleString("en-US")],
  ];
  return (
    <div className="grid gap-8 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-12">
      <div className="space-y-4 rounded-xl bg-panel p-5 sm:p-6">
        <Choice label="Start from" value={name} options={Object.entries(SCENARIOS).map(([k, s]) => [k as keyof typeof SCENARIOS, s.name] as const)} onChange={(k) => { setName(k); setV(SCENARIOS[k].inputs); }} />
        <LogSlider label="Daily active users" value={v.users} lo={1_000} hi={1e9} text={compact(v.users)} onChange={(users) => set({ users })} />
        <Slider label="Reads per user per day" min={1} max={200} step={1} value={v.reads} text={String(v.reads)} onChange={(reads) => set({ reads })} />
        <Slider label="Writes per user per day" min={1} max={100} step={1} value={v.writes} text={String(v.writes)} onChange={(writes) => set({ writes })} />
        <LogSlider label="Size of each item" value={v.size} lo={100} hi={100e6} text={bytes(v.size)} onChange={(size) => set({ size })} />
        <Slider label="Peak compared with average" min={1} max={10} step={0.5} value={v.peak} text={`${v.peak}×`} onChange={(peak) => set({ peak })} />
        <Slider label="Years kept" min={1} max={10} step={1} value={v.years} text={String(v.years)} onChange={(years) => set({ years })} />
        <Slider label="Copies of the data" min={1} max={5} step={1} value={v.copies} text={String(v.copies)} onChange={(copies) => set({ copies })} />
      </div>
      <div aria-live="polite">
        <p className="num text-[clamp(44px,8vw,84px)] font-semibold leading-none tracking-tight">{compact(r.peak)}</p>
        <p className="mt-2 text-lg text-mute">requests a second at peak</p>
        <dl className="mt-8">
          {rows.map(([label, how, value]) => (
            <div key={label} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 border-b border-line py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_9rem]">
              <dt className="font-medium">{label}</dt>
              <dd className="num order-3 text-sm text-mute sm:order-none sm:text-[15px]">{how}</dd>
              <dd className="num text-right text-lg font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        <h2 className="mt-9 text-2xl">What that means</h2>
        <ul className="mt-3 max-w-prose list-disc space-y-1.5 pl-5 marker:text-mute">{verdict.map((t) => <li key={t}>{t}</li>)}</ul>
        <Link href={link} className="btn btn-main mt-7">Try this load in the playground</Link>
        {slices > 1 && <p className="mt-2 text-sm text-mute">Shows one of {slices} equal slices, since one region wouldn’t carry it all.</p>}
      </div>
    </div>
  );
}
