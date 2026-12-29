"use client";
import Link from "next/link";
import { EMPTY, useDone, useStored } from "@/lib/store";

export function DoneMark({ slug, store = "done" }: { slug: string; store?: string }) {
  const [done] = useStored<string[]>(store, EMPTY);
  const yes = done.includes(slug);
  return (
    <span className={`grid size-6 shrink-0 place-items-center rounded-full text-sm ${yes ? "bg-inv text-inv-ink" : "shadow-[inset_0_0_0_1.5px_var(--line)]"}`}>
      <span aria-hidden>{yes ? "✓" : ""}</span>{yes && <span className="sr-only">Finished</span>}
    </span>
  );
}

export function FinishButton({ slug }: { slug: string }) {
  const [done, setDone] = useDone();
  const yes = done.includes(slug);
  return (
    <button aria-pressed={yes} className={`btn ${yes ? "btn-soft" : "btn-main"}`} onClick={() => setDone((d) => (yes ? d.filter((x) => x !== slug) : [...d, slug]))}>
      {yes ? "✓ Finished" : "Mark as finished"}
    </button>
  );
}

export function TrackCount({ lessons }: { lessons: readonly string[] }) {
  const [done] = useDone();
  return <span className="num">{lessons.filter((l) => done.includes(l)).length} of {lessons.length} finished</span>;
}

export function Continue({ lessons }: { lessons: { slug: string; title: string }[] }) {
  const [done] = useDone();
  const count = lessons.filter((l) => done.includes(l.slug)).length;
  const next = lessons.find((l) => !done.includes(l.slug));
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
      {next && <Link href={`/learn/${next.slug}`} className="btn btn-main">{count ? `Continue: ${next.title}` : "Start the first lesson"}</Link>}
      <p className="num text-mute">{count === lessons.length ? "You’ve finished every lesson." : `${count} of ${lessons.length} finished`}</p>
    </div>
  );
}
