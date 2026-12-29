import type { Metadata } from "next";
import { GlossaryList } from "@/components/glossary-list";
import { PageHead } from "@/components/page-head";
import { getLesson, slugify } from "@/lib/content";
import { GLOSSARY } from "@/lib/glossary";

export const metadata: Metadata = { title: "System design glossary", description: "Every system design term in one plain sentence, with a link to the lesson that explains it." };

export default function Page() {
  const rows = GLOSSARY.map((g) => {
    const lesson = getLesson(g.lesson);
    if (!lesson) throw new Error(`Glossary term ${g.term} points to a missing lesson: ${g.lesson}`);
    return { id: slugify(g.term), term: g.term, meaning: g.meaning, href: `/learn/${g.lesson}`, lesson: lesson.title };
  });
  return (
    <main id="main" className="wrap pb-20">
      <PageHead title="Glossary"><p>{rows.length} terms in plain words, each linked to the lesson that explains it properly.</p></PageHead>
      <GlossaryList rows={rows} />
    </main>
  );
}
