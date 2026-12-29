import type { Metadata } from "next";
import { CheatSheet, type SheetView } from "@/components/cheat-sheet";
import { SHEETS } from "@/lib/cheats";
import { describeStep } from "@/lib/content";

const COUNT = SHEETS.reduce((n, s) => n + s.rows.length, 0);
export const metadata: Metadata = { title: "System design cheat sheet", description: `${COUNT} answers you can search, pin and print: latency numbers, capacity, databases, caching, failures, security and interviews, plus sums that work themselves out.` };

const titleOf = (href: string) => (href === "/practice" ? "Mock interviews" : describeStep(href).title.replace(/^Design: /, ""));

export default function Page() {
  // Links are named here, so one that leads nowhere fails the build.
  const sheets: SheetView[] = SHEETS.map(({ links, rows, ...s }) => ({ ...s, rows: rows.map((cells, i) => ({ id: `${s.id}:${cells[0]}`, cells, href: links[i], to: titleOf(links[i]), scale: s.scale?.[i] })) }));
  return (
    <main id="main" className="wrap pb-24">
      <CheatSheet sheets={sheets} count={COUNT} />
    </main>
  );
}
