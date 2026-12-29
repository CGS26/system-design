import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import matter from "gray-matter";
import { CASE_ORDER, LESSON_ORDER, LEVELS, TRACKS, type Level } from "./curriculum";
import { LABS } from "./labs";
import { SHEETS } from "./cheats";
import { GLOSSARY } from "./glossary";
import { CHALLENGES } from "./sim/challenges";
import type { SearchItem } from "@/components/palette";

export interface Doc { slug: string; title: string; summary: string; body: string; minutes: number; headings: string[]; sims: number }
export interface Case extends Doc { ask: string; level: Level; kind: string; focus: string }

function load(dir: string, slug: string): { data: Record<string, string>; doc: Doc } {
  const { data, content } = matter(readFileSync(join(process.cwd(), "content", dir, `${slug}.md`), "utf8"));
  const sims = (content.match(/^```(sim|lab)/gm) ?? []).length;
  const words = content.replace(/```[\s\S]*?```/g, "").split(/\s+/).length;
  return {
    data,
    doc: {
      slug, title: data.title, summary: data.summary ?? data.ask, body: content, sims,
      minutes: Math.max(2, Math.round(words / 200 + sims * 1.5)),
      headings: [...content.matchAll(/^## (.+)$/gm)].map((m) => m[1]),
    },
  };
}

const lessons = new Map(LESSON_ORDER.map((s) => [s, load("lessons", s).doc]));
const cases = new Map(CASE_ORDER.map((s) => {
  const { data, doc } = load("cases", s);
  if (!LEVELS.some((l) => l.name === data.level) || !data.kind) throw new Error(`Case ${s} needs a known level and a kind`);
  return [s, { ...doc, ask: data.ask, level: data.level as Level, kind: data.kind, focus: data.focus } satisfies Case];
}));

/** Bold phrases are the terms a lesson defines, so they are worth finding. */
const terms = (d: Doc) => [...new Set([...d.body.matchAll(/\*\*(.+?)\*\*/g)].map((m) => m[1]))].join(" ");

export const allLessons = () => [...lessons.values()];
export const allCases = () => [...cases.values()];
export const getLesson = (s: string) => lessons.get(s);
export const getCase = (s: string) => cases.get(s);
export const trackOf = (s: string) => TRACKS.find((t) => (t.lessons as readonly string[]).includes(s))!;
export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function searchItems(): SearchItem[] {
  const pages: [string, string][] = [["Learn", "/learn"], ["Playground", "/playground"], ["Labs", "/labs"], ["Case studies", "/cases"], ["Cheat sheet", "/cheatsheet"], ["Estimator", "/estimate"], ["Practice", "/practice"], ["Glossary", "/glossary"]];
  return [
    ...pages.map(([title, href]) => ({ title, href, group: "Go to", text: "" })),
    ...allLessons().map((l) => ({ title: l.title, href: `/learn/${l.slug}`, group: "Lesson", text: `${l.summary} ${l.headings.join(" ")} ${terms(l)}` })),
    ...allLessons().flatMap((l) => l.headings.map((h) => ({ title: h, href: `/learn/${l.slug}#${slugify(h)}`, group: l.title, text: l.title }))),
    ...GLOSSARY.map((g) => ({ title: g.term, href: `/glossary#${slugify(g.term)}`, group: "Glossary", text: g.meaning })),
    ...LABS.map((l) => ({ title: `${l.title} lab`, href: `/labs/${l.slug}`, group: "Lab", text: l.ask })),
    ...allCases().map((c) => ({ title: `Design: ${c.title}`, href: `/cases/${c.slug}`, group: "Case study", text: `${c.ask} ${c.level} ${c.kind} ${c.focus} ${terms(c)}` })),
    ...CHALLENGES.map((c) => ({ title: `Challenge: ${c.title}`, href: `/playground?challenge=${c.id}`, group: "Playground", text: c.brief })),
    ...SHEETS.map((s) => ({ title: s.title, href: `/cheatsheet#${s.id}`, group: "Cheat sheet", text: s.rows.flat().join(" ") })),
  ];
}
