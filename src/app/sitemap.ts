import type { MetadataRoute } from "next";
import { CASE_ORDER, LESSON_ORDER } from "@/lib/curriculum";
import { INTERVIEWS } from "@/lib/interviews";
import { PATHS } from "@/lib/paths";
import { LABS } from "@/lib/labs";
import { SITE } from "@/lib/site";
export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/learn", "/playground", "/labs", "/cases", "/cheatsheet", "/estimate", "/practice", "/glossary", "/paths", ...PATHS.map((p) => `/paths/${p.slug}`), ...LESSON_ORDER.map((s) => `/learn/${s}`), ...CASE_ORDER.map((s) => `/cases/${s}`), ...INTERVIEWS.map((i) => `/interview/${i.slug}`), ...LABS.map((l) => `/labs/${l.slug}`)].map((p) => ({ url: SITE + p }));
}
