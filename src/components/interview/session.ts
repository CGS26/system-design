import type { Answers, Score } from "@/lib/interviews";
import type { Verdict } from "@/lib/sim/challenges";

export const MINUTES = 45;
/** One attempt, kept in the browser so a reload or a trip to the playground loses nothing. */
export interface Session extends Answers { endsAt: number; stage: number; /** The design step gives away the traffic, so estimates close once it has been seen. */ locked?: boolean; result?: { score: Score; verdict: Verdict; late: boolean } }
export const NO_SESSION: Session | null = null;
export interface Best { best: number; tries: number }
export const NO_BESTS: Record<string, Best> = {};
export const deadline = () => Date.now() + MINUTES * 60_000;
export const isLate = (endsAt: number) => Date.now() > endsAt;
