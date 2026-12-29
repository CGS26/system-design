import type { Design } from "./sim/codec";

/** A design the reader chose to keep. Lives in this browser only. */
export interface Saved extends Design { id: string; name: string; at: number }
export const NO_DESIGNS: Saved[] = [];
export const MAX_SAVED = 100;
const NAME_MAX = 60;

export const tidyName = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, NAME_MAX);

/** "Checkout", then "Checkout 2", so two designs never look the same in the list. */
export function freeName(list: Saved[], wanted: string, except?: string): string {
  const base = tidyName(wanted) || "Untitled design";
  const taken = new Set(list.filter((d) => d.id !== except).map((d) => d.name.toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  let i = 2;
  while (taken.has(`${base} ${i}`.toLowerCase())) i++;
  return `${base} ${i}`;
}
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const addSaved = (list: Saved[], id: string, name: string, d: Design, at = Date.now()): Saved[] =>
  [{ id, name: freeName(list, name), at, graph: d.graph, traffic: d.traffic }, ...list];
/** Never brings back a design that was deleted in another tab. */
export const updateSaved = (list: Saved[], id: string, d: Design, at = Date.now()): Saved[] =>
  list.map((x) => (x.id === id ? { ...x, graph: d.graph, traffic: d.traffic, at } : x));
export const renameSaved = (list: Saved[], id: string, name: string): Saved[] =>
  list.map((x) => (x.id === id && tidyName(name) ? { ...x, name: freeName(list, name, id) } : x));
