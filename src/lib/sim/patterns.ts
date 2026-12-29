import type { Pattern } from "./types";

/** How traffic changes over time. Each returns a multiple of the slider's value. */
export const PATTERNS: Record<Pattern, { name: string; about: string; at: (t: number) => number }> = {
  steady: { name: "Steady", about: "The same rate all the time.", at: () => 1 },
  daily: { name: "Day and night", about: "A smooth wave, 24 seconds to a day.", at: (t) => 1 + 0.7 * Math.sin((t / 24) * 2 * Math.PI) },
  spikes: { name: "Spikes", about: "Five times the traffic for 5 seconds in every 20.", at: (t) => (t % 20 >= 15 ? 5 : 1) },
  growth: { name: "Growth", about: "Climbs to ten times over a minute, then starts again.", at: (t) => Math.pow(10, (t % 60) / 60) },
};
