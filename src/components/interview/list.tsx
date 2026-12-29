"use client";
import Link from "next/link";
import { INTERVIEWS } from "@/lib/interviews";
import { useStored } from "@/lib/store";
import { NO_BESTS } from "./session";

export function InterviewList() {
  const [bests] = useStored("interviews", NO_BESTS);
  return (
    <ul className="grid gap-x-12 md:grid-cols-2">
      {INTERVIEWS.map((i) => (
        <li key={i.slug}>
          <Link href={`/interview/${i.slug}`} className="flex min-h-16 items-center justify-between gap-4 border-b border-line py-3 hover:border-ink">
            <span><span className="block text-lg font-medium">{i.title}</span><span className="text-[15px] text-mute">{i.level}</span></span>
            <span className="num shrink-0 text-right">{bests[i.slug] ? <><span className="font-semibold">{bests[i.slug].best}</span><span className="text-mute"> of 100</span></> : <span className="text-[15px] text-mute">Not tried</span>}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
