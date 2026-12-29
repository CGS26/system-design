"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { NAV } from "@/lib/nav";
import { Palette, type SearchItem } from "./palette";

export function Mark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <rect x="2" y="9" width="20" height="4" fill="currentColor" />
      <path d="M5 13h4v9H5zM15 13h4v9h-4z" fill="currentColor" />
      <path d="M12 8L8 1.500h8z" fill="var(--load)" />
    </svg>
  );
}

function ThemeButton() {
  const flip = () => {
    const el = document.documentElement;
    const next = el.dataset.theme === "dark" ? "light" : "dark";
    el.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch { /* storage blocked */ }
  };
  return (
    <button onClick={flip} aria-label="Switch between light and dark" className="grid size-11 place-items-center rounded-lg hover:bg-panel">
      <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden><circle cx="10" cy="10" r="7.250" fill="none" stroke="currentColor" strokeWidth="1.500" /><path d="M10 2.750a7.250 7.250 0 010 14.500z" fill="currentColor" /></svg>
    </button>
  );
}

export function Header({ items }: { items: SearchItem[] }) {
  const path = usePathname();
  const [search, setSearch] = useState(false);
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest?.("input, textarea, select");
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) { e.preventDefault(); setSearch(true); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const here = (h: string) => path === h || path.startsWith(`${h}/`);
  return (
    <header className="no-print sticky top-0 z-40 border-b border-line bg-bg">
      <div className="wrap flex h-15 items-center gap-1">
        <Link href="/" className="mr-4 flex min-h-11 items-center gap-2.5 text-[17px] font-semibold tracking-tight"><Mark />Loadbearing</Link>
        <nav aria-label="Main" className="hidden flex-1 lg:flex">
          {NAV.map(([label, href]) => (
            <Link key={href} href={href} aria-current={here(href) ? "page" : undefined}
              className={`flex min-h-11 items-center rounded-lg px-3 text-[15px] ${here(href) ? "font-semibold" : "text-mute hover:text-ink"}`}>{label}</Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <button onClick={() => setSearch(true)} className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-[15px] text-mute hover:text-ink">
            <svg width="17" height="17" viewBox="0 0 20 20" aria-hidden><path d="M8.500 3a5.500 5.500 0 100 11 5.500 5.500 0 000-11M12.700 12.700L17 17" fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" /></svg>
            Search<kbd className="hidden rounded border border-line px-1.5 font-sans text-[13px] sm:inline">⌘K</kbd>
          </button>
          <ThemeButton />
          <details ref={menu} className="lg:hidden">
            <summary aria-label="Menu" className="grid size-11 list-none place-items-center rounded-lg [&::-webkit-details-marker]:hidden">
              <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden><path d="M3 6.500h14M3 13.500h14" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" /></svg>
            </summary>
            <nav aria-label="Main" className="absolute inset-x-0 top-15 border-b border-line bg-bg px-5 pb-4">
              {NAV.map(([label, href]) => (
                <Link key={href} href={href} onClick={() => menu.current?.removeAttribute("open")} className={`flex min-h-12 items-center border-b border-line text-lg last:border-0 ${here(href) ? "font-semibold" : ""}`}>{label}</Link>
              ))}
            </nav>
          </details>
        </div>
      </div>
      {search && <Palette items={items} onClose={() => setSearch(false)} />}
    </header>
  );
}
