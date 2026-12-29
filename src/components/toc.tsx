"use client";
import { useEffect, useState } from "react";

/** Contents of the current page, marking the section being read. */
export function Toc({ items }: { items: { id: string; title: string }[] }) {
  const [at, setAt] = useState("");
  useEffect(() => {
    const heads = items.map((i) => document.getElementById(i.id)).filter((h) => h !== null);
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
  }, [items]);
  return (
    <ul>
      {items.map((i) => (
        <li key={i.id}><a href={`#${i.id}`} aria-current={at === i.id ? "location" : undefined} className={`flex min-h-8 items-center py-1 text-[15px] leading-snug ${at === i.id ? "font-semibold" : "text-mute hover:text-ink"}`}>{i.title}</a></li>
      ))}
    </ul>
  );
}
