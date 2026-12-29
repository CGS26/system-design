import Link from "next/link";
import { Children, isValidElement, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { Lab } from "./labs";
import { LiveSystem } from "./live-system";
import { Quiz, type Question } from "./quiz";
import { LABS, type LabSlug } from "@/lib/labs";
import { isPreset } from "@/lib/sim/presets";
import { slugify } from "@/lib/content";

/** "Q:" question, "-" wrong, "*" right, ">" explanation. */
export function parseQuiz(src: string): Question[] {
  const out: Question[] = [];
  for (const line of src.split("\n")) {
    const t = line.slice(2).trim();
    if (line.startsWith("Q:")) out.push({ q: t, options: [], why: "" });
    else if (/^[-*] /.test(line)) out.at(-1)?.options.push({ text: t, right: line[0] === "*" });
    else if (line.startsWith("> ")) out.at(-1)!.why = t;
  }
  for (const q of out)
    if (q.options.filter((o) => o.right).length !== 1 || !q.why) throw new Error(`Quiz needs one right answer and an explanation: ${q.q}`);
  return out;
}

const plain = (n: ReactNode): string =>
  Children.toArray(n).map((c) => (isValidElement<{ children?: ReactNode }>(c) ? plain(c.props.children) : String(c))).join("");

const components: Components = {
  h2: ({ children }) => <h2 id={slugify(plain(children))}>{children}</h2>,
  table: ({ children }) => <div className="tbl" tabIndex={0} role="region" aria-label="Table"><table>{children}</table></div>,
  a: ({ href = "", children }) => <Link href={href}>{children}</Link>,
  pre: ({ children }) => {
    const code = Children.toArray(children)[0];
    if (isValidElement<{ className?: string; node?: { data?: { meta?: string } }; children?: ReactNode }>(code)) {
      const [, lang = "", arg = ""] = /language-(\w+)(?::([\w-]+))?/.exec(code.props.className ?? "") ?? [];
      const text = plain(code.props.children).trim();
      if (lang === "sim") {
        if (!isPreset(arg)) throw new Error(`Unknown system: ${arg}`);
        return <LiveSystem preset={arg} caption={text || undefined} />;
      }
      if (lang === "lab") {
        if (!LABS.some((l) => l.slug === arg)) throw new Error(`Unknown lab: ${arg}`);
        return <Lab slug={arg as LabSlug} />;
      }
      if (lang === "quiz") return <Quiz questions={parseQuiz(text)} />;
    }
    return <pre tabIndex={0}>{children}</pre>;
  },
};

export function Markdown({ source }: { source: string }) {
  // Fold "```sim name" into one language token, since the info string is otherwise dropped.
  const src = source.replace(/^```(sim|lab) ([\w-]+)$/gm, "```$1:$2");
  return <div className="prose"><ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>{src}</ReactMarkdown></div>;
}
