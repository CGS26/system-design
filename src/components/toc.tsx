"use client";
import { useEffect, useState } from "react";

/** The id of the section being read. Pass the ids as one string, separated by spaces, so the listener is only set up once. */
export function useSectionAt(ids: string) {
  const [at, setAt] = useState("");
  useEffect(() => {
    const heads = ids.split(" ").map((i) => document.getElementById(i)).filter((h) => h !== null);
    let frame = 0;
    const read = () => {
      frame = 0;
      // The last heading above the upper third of the window is the one being read.
      const line = window.innerHeight / 3;
      setAt(heads.findLast((h) => h.getBoundingClientRect().top < line)?.id ?? "");
    };
    const onScroll = () => { frame ||= requestAnimationFrame(read); };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); };
  }, [ids]);
  return at;
}

/** Contents of the current page, marking the section being read. */
export function Toc({ items }: { items: { id: string; title: string }[] }) {
  const at = useSectionAt(items.map((i) => i.id).join(" "));
  return (
    <ul>
      {items.map((i) => (
        <li key={i.id}><a href={`#${i.id}`} aria-current={at === i.id ? "location" : undefined} className={`flex min-h-8 items-center py-1 text-[15px] leading-snug ${at === i.id ? "font-semibold" : "text-mute hover:text-ink"}`}>{i.title}</a></li>
      ))}
    </ul>
  );
}
