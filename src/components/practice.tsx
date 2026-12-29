"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Choice } from "./labs/ui";
import { CARDS, type Card } from "@/lib/cards";
import { useStored } from "@/lib/store";

/** Leitner boxes: each correct answer pushes the next review further out. */
const DAYS = [0, 1, 3, 7, 16, 35];
interface Seen { box: number; due: number }
const NONE: Record<string, Seen> = {};

export function Flashcards() {
  const [seen, setSeen] = useStored<Record<string, Seen>>("cards", NONE);
  const [topic, setTopic] = useState("All");
  const [deck, setDeck] = useState<Card[] | null>(null);
  const [shown, setShown] = useState(false);
  const [score, setScore] = useState({ right: 0, total: 0 });
  const topics = ["All", ...new Set(CARDS.map((c) => c.topic))];
  const pool = CARDS.filter((c) => topic === "All" || c.topic === topic);
  const known = pool.filter((c) => (seen[c.id]?.box ?? 0) >= 3).length;

  const start = (all: boolean) => {
    const now = Date.now();
    const due = pool.filter((c) => all || !seen[c.id] || seen[c.id].due <= now);
    setDeck(due.map((c) => [Math.random(), c] as const).sort((a, b) => a[0] - b[0]).slice(0, 12).map((x) => x[1]));
    setShown(false);
    setScore({ right: 0, total: 0 });
  };
  const answer = (right: boolean) => {
    const card = deck![0];
    const box = right ? Math.min(5, (seen[card.id]?.box ?? 0) + 1) : 0;
    setSeen((s) => ({ ...s, [card.id]: { box, due: Date.now() + DAYS[box] * 86_400_000 } }));
    setScore((s) => ({ right: s.right + (right ? 1 : 0), total: s.total + 1 }));
    // Missed cards come round again before the session ends.
    setDeck(right ? deck!.slice(1) : [...deck!.slice(1), card]);
    setShown(false);
  };

  if (!deck)
    return (
      <div className="space-y-6">
        <Choice label="Topic" value={topic} options={topics.map((t) => [t, t] as const)} onChange={setTopic} />
        <p>{pool.length} cards, {known} you know well. Cards you get right come back after 1, 3, 7, 16 and then 35 days.</p>
        <button className="btn btn-main" onClick={() => start(false)}>Review what’s due</button>
      </div>
    );
  if (!deck.length)
    return (
      <div className="space-y-5">
        <h3 className="text-3xl">{score.total ? "Session finished" : "Nothing is due"}</h3>
        <p>{score.total ? `${score.right} right out of ${score.total} answers.` : "You’ve reviewed everything on this topic for now."}</p>
        <div className="flex flex-wrap gap-2"><button className="btn btn-main" onClick={() => start(true)}>Practise anyway</button><button className="btn btn-soft" onClick={() => setDeck(null)}>Change topic</button></div>
      </div>
    );
  const card = deck[0];
  return (
    <div>
      <p className="num text-sm text-mute">{card.topic}, {deck.length} left</p>
      <h3 className="mt-3 max-w-[24ch] text-[clamp(26px,4vw,38px)]">{card.q}</h3>
      {shown ? (
        <>
          <p className="mt-5 max-w-prose text-lg" aria-live="polite">{card.a} <Link className="link" href={`/learn/${card.lesson}`}>Lesson</Link></p>
          <div className="mt-7 flex flex-wrap gap-2"><button className="btn btn-soft" onClick={() => answer(false)}>Didn’t know it</button><button autoFocus className="btn btn-main" onClick={() => answer(true)}>Knew it</button></div>
        </>
      ) : <button autoFocus className="btn btn-main mt-8" onClick={() => setShown(true)}>Show the answer</button>}
    </div>
  );
}

const PHASES = [["Requirements", 5, "What must it do? For how many people? What can we leave out?"], ["Estimates", 5, "Requests, storage, bandwidth. Is it read or write heavy?"], ["API and data", 5, "One call per feature. Tables and the key you look them up by."], ["Main design", 10, "The simplest design that works. Trace one read and one write."], ["Deep dive", 15, "The hardest one or two parts. Compare options, then choose."], ["Wrap up", 5, "What fails first? What would you measure? What's next?"]] as const;

export function MockInterview({ prompts }: { prompts: { slug: string; title: string; ask: string; level: string }[] }) {
  const [pick, setPick] = useState(0);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [left, setLeft] = useState(45 * 60);
  const [notes, setNotes] = useStored("notes", "");
  useEffect(() => {
    if (endsAt === null) return;
    const id = setInterval(() => {
      const s = Math.max(0, Math.round((endsAt - Date.now()) / 1000));
      setLeft(s);
      if (!s) setEndsAt(null);
    }, 250);
    return () => clearInterval(id);
  }, [endsAt]);
  const spent = (45 * 60 - left) / 60;
  const phase = Math.min(PHASES.length - 1, PHASES.findIndex((_, i) => spent < PHASES.slice(0, i + 1).reduce((a, p) => a + p[1], 0)) + (left ? 0 : PHASES.length));
  const p = prompts[pick];
  return (
    <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
      <div>
        <label htmlFor="prompt" className="text-[15px]">Question</label>
        <select id="prompt" className="field mt-1" value={pick} onChange={(e) => setPick(+e.target.value)}>{[...new Set(prompts.map((x) => x.level))].map((l) => <optgroup key={l} label={l}>{prompts.map((x, i) => x.level === l && <option key={x.slug} value={i}>{x.title}</option>)}</optgroup>)}</select>
        <p className="mt-4 text-lg">{p.ask}</p>
        <p className="num mt-7 text-6xl font-semibold tracking-tight" role="timer">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn btn-main" disabled={!left} onClick={() => (endsAt === null ? setEndsAt(Date.now() + left * 1000) : setEndsAt(null))}>{endsAt !== null ? "Pause" : left === 45 * 60 ? "Start 45 minutes" : "Continue"}</button>
          {left < 45 * 60 && <button className="btn btn-soft" onClick={() => { setEndsAt(null); setLeft(45 * 60); }}>Start over</button>}
          <Link className="btn btn-soft" href={`/cases/${p.slug}`}>Compare with our answer</Link>
        </div>
        <ol className="mt-7">
          {PHASES.map(([name, min, ask], i) => (
            <li key={name} aria-current={i === phase ? "step" : undefined} className={`border-b border-line py-3 ${i < phase ? "text-mute" : ""}`}>
              <span className="flex justify-between"><span className={i === phase ? "font-semibold" : ""}>{name}</span><span className="num text-mute">{min} min</span></span>
              {i === phase && <span className="text-[15px]">{ask}</span>}
            </li>
          ))}
        </ol>
      </div>
      <div className="flex flex-col">
        <label htmlFor="notes" className="text-[15px]">Your notes, saved in this browser</label>
        <textarea id="notes" className="field mt-1 min-h-96 grow resize-y py-3 leading-relaxed" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={"Must do:\n\nMust be:\n\nReads/s, writes/s, storage:\n\nCalls:\n\nTables:"} />
      </div>
    </div>
  );
}
