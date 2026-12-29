import type { Graph, Rules, World } from "./types";

/** Cities people run servers in: a short code, latitude and longitude. */
export const PLACES: Record<string, readonly [string, number, number]> = {
  "Virginia": ["VA", 39, -77.5], "Oregon": ["OR", 45.8, -119.7], "São Paulo": ["SAO", -23.5, -46.6],
  "London": ["LON", 51.5, -0.1], "Frankfurt": ["FRA", 50.1, 8.7], "Cape Town": ["CPT", -33.9, 18.4],
  "Dubai": ["DXB", 25.2, 55.3], "Mumbai": ["BOM", 19.1, 72.9], "Singapore": ["SIN", 1.35, 103.8],
  "Tokyo": ["TYO", 35.7, 139.7], "Sydney": ["SYD", -33.9, 151.2],
};
const place = (name: string) => (Object.hasOwn(PLACES, name) ? PLACES[name] : undefined);

export const MAX_REGIONS = 6;
export const DEFAULT_DELAY = 80;
export const DEFAULT_WORLD: World = { regions: ["A", "B", "C"] };
export const RULES: Rules = { scaleAfter: 3, scaleTarget: 0.6, coldStart: 600, breakerWait: 5, breakerSlow: 1_000, cacheWarm: 8 };
/** The lowest and highest each rule can be set to. */
export const RULE_RANGE: Record<keyof Rules, readonly [number, number]> = {
  scaleAfter: [0, 60], scaleTarget: [0.3, 0.9], coldStart: [0, 5_000], breakerWait: [1, 60], breakerSlow: [50, 5_000], cacheWarm: [1, 60],
};

export const worldOf = (g: Graph) => g.world ?? DEFAULT_WORLD;
export const rulesOf = (g: Graph): Rules => ({ ...RULES, ...g.world?.rules });
export const regionName = (g: Graph, r = 0) => worldOf(g).regions[r] ?? "?";
/** Short enough to fit on a component. */
export const regionCode = (g: Graph, r = 0) => {
  const name = regionName(g, r);
  if (place(name)) return place(name)![0];
  if (name.length <= 3) return name;
  // "Region 1" and "Region 2" become R1 and R2, not REG twice.
  const words = name.split(/[\s_-]+/).filter(Boolean);
  return (words.length > 1 ? words.map((w) => w[0]).join("") : name).slice(0, 3).toUpperCase();
};
export const pairKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);
/** Milliseconds for a round trip between two regions. */
export const delayOf = (w: World, a: number, b: number) => (a === b ? 0 : w.delay?.[pairKey(a, b)] ?? DEFAULT_DELAY);

/** A round trip estimated from distance, allowing for cables that don't run straight. Null unless both are known places. */
export function distanceDelay(a: string, b: string): number | null {
  const p = place(a), q = place(b);
  if (!p || !q) return null;
  const rad = Math.PI / 180;
  const h = Math.sin(((q[1] - p[1]) * rad) / 2) ** 2 + Math.cos(p[1] * rad) * Math.cos(q[1] * rad) * Math.sin(((q[2] - p[2]) * rad) / 2) ** 2;
  return Math.round(2 + 2 * 6371 * Math.asin(Math.sqrt(h)) * 0.0138);
}

/** Renames a region. Between two known places the delay follows the distance. */
export function nameRegion(w: World, r: number, name: string): World {
  const regions = w.regions.map((x, i) => (i === r ? name : x));
  const delay = { ...w.delay };
  regions.forEach((other, i) => {
    const d = i === r ? null : distanceDelay(name, other);
    if (d !== null) delay[pairKey(r, i)] = d;
  });
  return { ...w, regions, delay };
}

export function addRegion(w: World): World {
  if (w.regions.length >= MAX_REGIONS) return w;
  const free = (names: string[]) => names.find((n) => !w.regions.includes(n));
  const name = (w.regions.some(place) ? free(Object.keys(PLACES)) : undefined) ?? free([..."ABCDEFG"])!;
  return nameRegion({ ...w, regions: [...w.regions, name] }, w.regions.length, name);
}

/** Removes a region. Whatever was in it moves to the first one left. */
export function removeRegion(g: Graph, r: number): Graph {
  const w = worldOf(g);
  if (w.regions.length < 2) return g;
  const to = (i: number) => (i > r ? i - 1 : i);
  const delay: Record<string, number> = {};
  for (const [k, v] of Object.entries(w.delay ?? {})) {
    const [a, b] = k.split("-").map(Number);
    if (a !== r && b !== r) delay[pairKey(to(a), to(b))] = v;
  }
  return {
    ...g,
    world: { ...w, regions: w.regions.filter((_, i) => i !== r), delay },
    nodes: g.nodes.map((n) => (n.region === undefined ? n : { ...n, region: (n.region === r ? 0 : to(n.region)) || undefined })),
  };
}

/** The same design with every number back to standard, which is how challenges are graded. */
export const standard = (g: Graph): Graph => ({
  nodes: g.nodes.map((n) => ({ ...n, cap: undefined, base: undefined, price: undefined, users: undefined, leak: undefined, every: undefined, lasts: undefined })),
  edges: g.edges,
});
