import { expect, it } from "vitest";
import { HERO_GOAL, heroGraph, heroTraffic, type Fix } from "./hero";
import { settle } from "./engine";

const error = (fixes: Fix[], rps = HERO_GOAL) => settle(heroGraph(fixes), heroTraffic(rps)).metrics.errorRate;
it("the hero puzzle needs all three fixes", () => {
  expect(error([], 3_000)).toBeLessThan(0.01);
  expect(error(["servers", "cache", "cdn"])).toBeLessThan(0.01);
  for (const pair of [["servers", "cache"], ["servers", "cdn"], ["cache", "cdn"]] as Fix[][]) expect(error(pair)).toBeGreaterThan(0.01);
});
