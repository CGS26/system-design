import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CARDS } from "./cards";
import { CASE_ORDER, LESSON_ORDER } from "./curriculum";
import { GLOSSARY } from "./glossary";
import { LABS } from "./labs";

const files = (d: string) => readdirSync(`content/${d}`).map((f) => f.replace(/\.md$/, "")).sort();
const body = (d: string, s: string) => readFileSync(`content/${d}/${s}.md`, "utf8");

describe("course", () => {
  it("lists every lesson and case exactly once", () => {
    expect([...LESSON_ORDER].sort()).toEqual(files("lessons"));
    expect([...CASE_ORDER].sort()).toEqual(files("cases"));
  });

  it.each(LESSON_ORDER)("%s is in depth, has a quiz and has no repeated headings", (slug) => {
    const text = body("lessons", slug);
    expect(text.split(/\s+/).length).toBeGreaterThan(700);
    expect(text).toContain("```quiz");
    const heads = [...text.matchAll(/^## (.+)$/gm)].map((m) => m[1].toLowerCase());
    expect(new Set(heads).size).toBe(heads.length);
  });

  it("points glossary terms, flashcards and labs at real lessons", () => {
    for (const x of [...GLOSSARY, ...CARDS, ...LABS]) expect(LESSON_ORDER, JSON.stringify(x)).toContain(x.lesson);
    expect(GLOSSARY.every((g) => g.term && g.meaning)).toBe(true);
    expect(new Set(GLOSSARY.map((g) => g.term.toLowerCase())).size).toBe(GLOSSARY.length);
    expect(new Set(CARDS.map((c) => c.id)).size).toBe(CARDS.length);
  });

  it("gives every lesson at least one flashcard", () => {
    const covered = new Set(CARDS.map((c) => c.lesson));
    expect(LESSON_ORDER.filter((l) => !covered.has(l))).toEqual([]);
  });
});
