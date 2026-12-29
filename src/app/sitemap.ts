import type { MetadataRoute } from "next";
import { CASE_ORDER, LESSON_ORDER } from "@/lib/curriculum";
import { LABS } from "@/lib/labs";
import { SITE } from "@/lib/site";
export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/learn", "/playground", "/labs", "/cases", "/cheatsheet", "/estimate", "/practice", "/glossary", ...LESSON_ORDER.map((s) => `/learn/${s}`), ...CASE_ORDER.map((s) => `/cases/${s}`), ...LABS.map((l) => `/labs/${l.slug}`)].map((p) => ({ url: SITE + p }));
}
