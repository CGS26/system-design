import type { Metadata } from "next";
import { CaseList } from "@/components/case-list";
import { PageHead } from "@/components/page-head";
import { allCases } from "@/lib/content";

export const metadata: Metadata = { title: "Case studies, beginner to advanced", description: "Real products designed step by step, from a personal blog to a stock exchange, each with a live version you can overload." };

export default function Page() {
  const cases = allCases().map(({ slug, title, ask, level, kind, focus, minutes }) => ({ slug, title, ask, level, kind, focus, minutes }));
  return (
    <main id="main" className="wrap pb-20">
      <PageHead title="Case studies"><p>{cases.length} real products, designed step by step. Start with a blog and work up to a stock exchange. Each has a running version you can overload.</p></PageHead>
      <CaseList cases={cases} />
    </main>
  );
}
