import type { Pattern, Traffic } from "./types";

interface Shape { name: string; peak: number; every: number; about: (peak: number, every: number) => string; at: (t: number, peak: number, every: number) => number }
/** How traffic changes over time. `at` returns a multiple of the slider's value; `peak` and `every` are defaults. */
export const PATTERNS: Record<Pattern, Shape> = {
  steady: { name: "Steady", peak: 1, every: 20, about: () => "The same rate all the time.", at: () => 1 },
  daily: { name: "Day and night", peak: 2, every: 24, about: (p, e) => `A smooth wave from ${p}× down to 1/${p}, with ${e} seconds to a day.`, at: (t, p, e) => p ** Math.sin((t / e) * 2 * Math.PI) },
  spikes: { name: "Spikes", peak: 5, every: 20, about: (p, e) => `${p}× the traffic for the last quarter of every ${e} seconds.`, at: (t, p, e) => (t % e >= e * 0.75 ? p : 1) },
  growth: { name: "Growth", peak: 10, every: 60, about: (p, e) => `Climbs to ${p}× over ${e} seconds, then starts again.`, at: (t, p, e) => p ** ((t % e) / e) },
};
export const shapeOf = (t: Traffic) => {
  const s = PATTERNS[t.pattern ?? "steady"];
  return { ...s, peak: t.peak ?? s.peak, every: t.every ?? s.every };
};
