import "server-only";
import { INTERVIEWS } from "./interviews";
import { PATHS, type Path } from "./paths";
import { PRESETS, isPreset } from "./sim/presets";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import matter from "gray-matter";
import { CASE_ORDER, LESSON_ORDER, LEVELS, TRACKS, type Level } from "./curriculum";
import { LABS } from "./labs";
import { SHEETS } from "./cheats";
import { SUMS } from "./sums";
import { GLOSSARY } from "./glossary";
import { CHALLENGES } from "./sim/challenges";
import type { SearchItem } from "./site-search";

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
  const pages: [string, string][] = [["Learn", "/learn"], ["Playground", "/playground"], ["Labs", "/labs"], ["Case studies", "/cases"], ["Cheat sheet", "/cheatsheet"], ["Estimator", "/estimate"], ["Practice", "/practice"], ["Glossary", "/glossary"], ["Learning paths", "/paths"]];
  return [
    ...pages.map(([title, href]) => ({ title, href, group: "Go to", text: "" })),
    ...allLessons().map((l) => ({ title: l.title, href: `/learn/${l.slug}`, group: "Lesson", text: `${l.summary} ${l.headings.join(" ")} ${terms(l)}` })),
    ...allLessons().flatMap((l) => l.headings.map((h) => ({ title: h, href: `/learn/${l.slug}#${slugify(h)}`, group: l.title, text: l.title }))),
    ...GLOSSARY.map((g) => ({ title: g.term, href: `/glossary#${slugify(g.term)}`, group: "Glossary", text: g.meaning })),
    ...LABS.map((l) => ({ title: `${l.title} lab`, href: `/labs/${l.slug}`, group: "Lab", text: l.ask })),
    ...allCases().map((c) => ({ title: `Design: ${c.title}`, href: `/cases/${c.slug}`, group: "Case study", text: `${c.ask} ${c.level} ${c.kind} ${c.focus} ${terms(c)}` })),
    ...PATHS.map((p) => ({ title: p.title, href: `/paths/${p.slug}`, group: "Path", text: `${p.who} ${p.result} plan roadmap` })),
    ...INTERVIEWS.map((i) => ({ title: `Mock interview: ${i.title}`, href: `/interview/${i.slug}`, group: "Practice", text: i.prompt })),
    ...CHALLENGES.map((c) => ({ title: `Challenge: ${c.title}`, href: `/playground?challenge=${c.id}`, group: "Playground", text: c.brief })),
    { title: "Working sums", href: "/cheatsheet#sums", group: "Cheat sheet", text: SUMS.map((s) => s.title).join(" ") + " formula calculator" },
    ...SHEETS.map((s) => ({ title: s.title, href: `/cheatsheet#${s.id}`, group: "Cheat sheet", text: s.rows.flat().join(" ") })),
  ];
}

const step = (href: string, title: string, kind: string, minutes: number) => ({ href, title, kind, minutes });
/** Turns a link from a learning path into a title, a kind and a time. Fails the build if it leads nowhere. */
export function describeStep(href: string) {
  const slug = href.split(/[/=]/).pop()!;
  if (href.startsWith("/learn/")) { const l = getLesson(slug); if (l) return step(href, l.title, "Lesson", l.minutes); }
  if (href.startsWith("/cases/")) { const c = getCase(slug); if (c) return step(href, `Design: ${c.title}`, "Case study", c.minutes); }
  if (href.startsWith("/labs/")) { const l = LABS.find((x) => x.slug === slug); if (l) return step(href, l.title, "Lab", l.minutes); }
  if (href.startsWith("/interview/")) { const i = INTERVIEWS.find((x) => x.slug === slug); if (i) return step(href, i.title, "Mock interview", 45); }
  if (href.startsWith("/playground?challenge=")) { const c = CHALLENGES.find((x) => x.id === slug); if (c) return step(href, c.title, "Challenge", 15); }
  if (href.startsWith("/playground?preset=") && isPreset(slug)) return step(href, PRESETS[slug].title, "Playground", 10);
  if (href === "/cheatsheet") return step(href, "Read the cheat sheet once more", "Cheat sheet", 10);
  throw new Error(`A learning path links to ${href}, which doesn't exist`);
}

/** The length of a path, added up from its own steps so the promise can't drift from the content. */
export function pathTime(p: Path): string {
  const minutes = [...new Set(p.stages.flatMap((s) => s.steps))].reduce((t, h) => t + describeStep(h).minutes, 0);
  return `${p.time}, about ${Math.round(minutes / 60)} hours in all`;
}
