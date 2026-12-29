import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { INTERVIEWS } from "./interviews";
import { LABS } from "./labs";
import { PATHS } from "./paths";
import { CHALLENGES } from "./sim/challenges";
import { isPreset } from "./sim/presets";

const real = (h: string) => {
  const s = h.split(/[/=]/).pop()!;
  if (h.startsWith("/learn/")) return existsSync(`content/lessons/${s}.md`);
  if (h.startsWith("/cases/")) return existsSync(`content/cases/${s}.md`);
  if (h.startsWith("/labs/")) return LABS.some((l) => l.slug === s);
  if (h.startsWith("/interview/")) return INTERVIEWS.some((i) => i.slug === s);
  if (h.startsWith("/playground?challenge=")) return CHALLENGES.some((c) => c.id === s);
  if (h.startsWith("/playground?preset=")) return isPreset(s);
  return h === "/cheatsheet";
};
describe("learning paths", () => {
  it.each(PATHS)("$slug leads only to pages that exist, once each", (p) => {
    const steps = p.stages.flatMap((s) => s.steps);
    expect(steps.filter((h) => !real(h))).toEqual([]);
    expect(new Set(steps).size).toBe(steps.length);
  });
});
