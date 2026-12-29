import { bytes, compact, ms, usd } from "./format";

/** What a field holds, which decides the suffixes it accepts. */
export type Unit = "count" | "bytes" | "percent" | "time";
export interface Field { start: string; label: string; unit: Unit }
export interface Answer { value: string; note?: string }
export interface Sum {
  id: string; title: string;
  /** Words with a {field} wherever a number can be changed. */
  text: string;
  fields: Record<string, Field>;
  run: (v: Record<string, number>) => Answer;
  link: string;
}

const SUFFIX: Record<Unit, Record<string, number>> = {
  count: { "": 1, k: 1e3, m: 1e6, b: 1e9, bn: 1e9, t: 1e12 },
  bytes: { "": 1, b: 1, k: 1e3, kb: 1e3, m: 1e6, mb: 1e6, g: 1e9, gb: 1e9, t: 1e12, tb: 1e12, pb: 1e15 },
  percent: { "": 0.01, "%": 0.01 },
  time: { "": 1, ms: 1, s: 1_000, min: 60_000, us: 0.001, "µs": 0.001 },
};

/** Reads "10M", "1.5 KB", "99.9%" or "200 ms" the way people write them. Null when it makes no sense. */
export function parseAmount(text: string, unit: Unit): number | null {
  const m = /^(\d+(?:\.\d*)?|\.\d+)([a-zµ%]*)$/.exec(text.toLowerCase().replace(/[\s,$]/g, ""));
  if (!m || !Object.hasOwn(SUFFIX[unit], m[2])) return null;
  const v = Number(m[1]) * SUFFIX[unit][m[2]];
  return Number.isFinite(v) && (unit !== "percent" || v <= 1) ? v : null;
}

/** Keeps as many digits as there are nines, so 99.99% never turns into 100%. */
export function nines(a: number): string {
  if (a >= 1) return "100%";
  const digits = Math.min(9, Math.max(1, Math.ceil(-Math.log10(1 - a) - 1e-9)));
  return `${Number((a * 100).toFixed(digits))}%`;
}
export function duration(seconds: number): string {
  const f = (v: number) => (v >= 10 ? Math.round(v).toString() : Number(v.toFixed(1)).toString());
  if (seconds < 1) return seconds <= 0 ? "0 s" : "under a second";
  if (seconds < 90) return `${f(seconds)} s`;
  if (seconds < 5_400) return `${f(seconds / 60)} min`;
  if (seconds < 129_600) return `${f(seconds / 3_600)} hours`;
  return `${f(seconds / 86_400)} days`;
}
const down = (a: number) => `Down ${duration((1 - a) * 30 * 86_400)} in 30 days`;
const n = (start: string, label: string, unit: Unit = "count"): Field => ({ start, label, unit });
const whole = (...v: number[]) => v.every((x) => Number.isInteger(x) && x > 0);
const NEEDS_WHOLE: Answer = { value: "?", note: "Use whole numbers above zero." };

export const SUMS: Sum[] = [
  { id: "rate", title: "Requests a second", text: "{users} people a day × {actions} actions each × {peak} at peak", link: "/estimate",
    fields: { users: n("10M", "People a day"), actions: n("20", "Actions each"), peak: n("3", "Peak compared with average") },
    run: (v) => { const avg = (v.users * v.actions) / 86_400; return { value: `${compact(avg * v.peak)}/s`, note: `${compact(avg)}/s on average` }; } },
  { id: "servers", title: "Servers", text: "{rate} requests a second ÷ {each} per server, kept {busy} busy", link: "/learn/scaling",
    fields: { rate: n("7k", "Requests a second"), each: n("1,000", "Requests a second for one server"), busy: n("60%", "How busy to keep them", "percent") },
    run: (v) => { if (!v.each || !v.busy) return { value: "?", note: "A server has to do some work." }; const c = Math.max(1, Math.ceil(v.rate / (v.each * v.busy) - 1e-9)); return { value: c.toLocaleString("en-US"), note: "Then add spares for the zone you might lose" }; } },
  { id: "storage", title: "Storage", text: "{writes} writes a day × {size} × {years} years × {copies} copies", link: "/learn/estimation",
    fields: { writes: n("20M", "Writes a day"), size: n("1 KB", "Size of each", "bytes"), years: n("5", "Years kept"), copies: n("3", "Copies") },
    run: (v) => ({ value: bytes(v.writes * v.size * 365 * v.years * v.copies), note: `${bytes(v.writes * v.size)} new each day` }) },
  { id: "bandwidth", title: "Bandwidth", text: "{rate} responses a second × {size}", link: "/learn/networking",
    fields: { rate: n("5k", "Responses a second"), size: n("200 KB", "Size of each", "bytes") },
    run: (v) => { const bits = v.rate * v.size * 8; return { value: `${bytes(v.rate * v.size)}/s`, note: `${bits >= 1e9 ? `${Number((bits / 1e9).toFixed(1))} Gbit/s` : `${Number((bits / 1e6).toFixed(1))} Mbit/s`}${bits > 5e9 ? ", a CDN's job" : ""}` }; } },
  { id: "in-flight", title: "Busy at once", text: "{rate} requests a second × {time} each", link: "/labs/queueing",
    fields: { rate: n("2k", "Requests a second"), time: n("150 ms", "Time for each", "time") },
    run: (v) => ({ value: Math.ceil((v.rate * v.time) / 1000 - 1e-9).toLocaleString("en-US"), note: "Threads or connections you need, by Little's law" }) },
  { id: "cache", title: "Speed with a cache", text: "{hit} hits at {fast}, and misses add {slow}", link: "/learn/caching",
    fields: { hit: n("90%", "Hit ratio", "percent"), fast: n("1 ms", "Time for the cache", "time"), slow: n("20 ms", "Time for the database", "time") },
    run: (v) => { const t = v.fast + (1 - v.hit) * v.slow; return { value: t < 10 ? `${Number(t.toFixed(1))} ms` : ms(t), note: `${Number(((1 - v.hit) * 100).toFixed(1))}% of reads still reach the database` }; } },
  { id: "chain", title: "Services in a row", text: "{count} services, each up {up}, all needed", link: "/learn/availability",
    fields: { count: n("5", "Services"), up: n("99.9%", "Availability of each", "percent") },
    run: (v) => { if (!whole(v.count)) return NEEDS_WHOLE; const a = v.up ** v.count; return { value: nines(a), note: down(a) }; } },
  { id: "spares", title: "Spare copies", text: "{count} copies, each up {up}, any one is enough", link: "/learn/replication",
    fields: { count: n("2", "Copies"), up: n("99%", "Availability of each", "percent") },
    run: (v) => { if (!whole(v.count)) return NEEDS_WHOLE; const a = 1 - (1 - v.up) ** v.count; return { value: nines(a), note: "Only if they never fail together" }; } },
  { id: "quorum", title: "Quorum", text: "{n} copies, write to {w}, read from {r}", link: "/labs/quorum",
    fields: { n: n("3", "Copies"), w: n("2", "Copies written"), r: n("2", "Copies read") },
    run: (v) => {
      if (!whole(v.n, v.w, v.r)) return NEEDS_WHOLE;
      if (v.w > v.n || v.r > v.n) return { value: "?", note: `There are only ${v.n} copies.` };
      return { value: v.r + v.w > v.n ? "Overlaps" : "May be stale", note: `Can lose ${v.n - v.w} and still write, ${v.n - v.r} and still read` };
    } },
  { id: "agent", title: "An agent's chances", text: "{steps} steps, each right {ok} of the time", link: "/learn/agent-reliability",
    fields: { steps: n("10", "Steps"), ok: n("95%", "How often a step is right", "percent") },
    run: (v) => (whole(v.steps) ? { value: v.ok ** v.steps > 0.99 ? nines(v.ok ** v.steps) : `${Math.round(v.ok ** v.steps * 100)}%`, note: "Finish with no mistake, if nothing catches one" } : NEEDS_WHOLE) },
  { id: "tokens", title: "Model bill", text: "{calls} calls a day × {tokens} tokens, at ${price} per million", link: "/learn/cost",
    fields: { calls: n("100k", "Calls a day"), tokens: n("2,000", "Tokens in each call"), price: n("2", "Dollars per million tokens") },
    run: (v) => ({ value: `${usd((v.calls * v.tokens * v.price * 30) / 1e6)}`, note: "A month. Use your provider's price" }) },
];
/** Splits a sum's text into plain words and field names. */
export const partsOf = (text: string) => text.split(/\{(\w+)\}/).map((t, i) => (i % 2 ? { field: t } : { words: t }));
