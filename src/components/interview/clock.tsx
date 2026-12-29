"use client";
import { useEffect, useState } from "react";
import { MINUTES } from "./session";

export function Clock({ endsAt, className = "" }: { endsAt: number; className?: string }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setLeft(Math.min(MINUTES * 60, Math.round((endsAt - Date.now()) / 1000)));
    const first = setTimeout(tick, 0), id = setInterval(tick, 500);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [endsAt]);
  if (left === null) return <span className={`num ${className}`}>--:--</span>;
  const s = Math.abs(left);
  return <span role="timer" className={`num ${left < 0 ? "text-fail" : left < 300 ? "text-load-ink" : ""} ${className}`}>{Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}{left < 0 ? " over" : ""}</span>;
}
