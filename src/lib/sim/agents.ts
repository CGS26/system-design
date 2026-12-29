/**
 * How well an agent does its work, as opposed to whether its parts are up.
 * An agent loops: ask the model, use a tool, look at the result, repeat. Small
 * chances of a mistake multiply with every step, and a wrong answer raises no
 * error. All figures are rounded and illustrative.
 */

/** Chance that one step goes wrong on a model that suits it. */
export const STEP_ERROR = 0.012;
/** Extra chance when a hard step goes to a small model. */
const SMALL_ERROR = 0.07;
/** Share of steps a small model handles as well as a large one. */
export const EASY = 0.7;
/** Steps that use a tool. */
export const TOOL_SHARE = 0.6;
/** Checking its own work costs this many more calls, and leaves this share of mistakes. */
const CHECK_CALLS = 0.3, CHECK_MISS = 0.35;
/** Tasks where the agent goes round in circles until something stops it, and how far it gets with no limit. */
const RUNAWAY = 0.02, FOREVER = 200;
/** Tasks that could do damage if wrong: refunds, deletions, messages. */
export const RISKY = 0.2;
/** Tasks with planted instructions inside something the agent reads, and how often they work. */
const PLANTED = 0.01, OBEYED = 0.5;
export const GUARD_CATCH = 0.9, HUMAN_CATCH = 0.9;
/** Tokens, in thousands: instructions and tools, what each past step adds, and the most kept when memory holds the rest. */
const FIXED = 2, PER_STEP = 1, KEPT = 2, USUAL = 4;

export interface Loop {
  /** Steps a typical task needs. */
  steps: number;
  /** Steps after which it gives up and says so. */
  limit?: number;
  /** Reviews its own work before moving on. */
  check?: boolean;
  /** Has somewhere outside the prompt to keep notes. */
  memory?: boolean;
}
export interface Work { calls: number; tools: number; tokens: number; heavy: number; stopped: number }

/** What one task costs the parts around the agent. */
export function workOf({ steps, limit, check, memory }: Loop): Work {
  const cut = limit === undefined ? 0 : Math.exp((-1.5 * limit) / steps);
  const normal = Math.min(steps * (1 - cut), limit ?? Infinity);
  const n = normal * (1 - RUNAWAY) + Math.min(limit ?? FOREVER, FOREVER) * RUNAWAY;
  const history = (Math.min(steps, limit ?? Infinity) - 1) / 2 * PER_STEP;
  const size = FIXED + (memory ? Math.min(history, KEPT) : history);
  const calls = n * (1 + (check ? CHECK_CALLS : 0));
  // A longer prompt keeps the GPU busy for longer.
  return { calls, tools: n * TOOL_SHARE, tokens: calls * size * 1000, heavy: Math.max(1, size / USUAL), stopped: 1 - (1 - cut) * (1 - RUNAWAY) };
}

export interface Setting extends Loop {
  /** Share of steps that a small model answers. */
  small: number;
  /** Uses a router, so the small model gets the easy steps first. */
  routed?: boolean;
  /** Tools or documents to look things up in. */
  grounded: boolean;
  /** Chance that a tool call works. */
  toolOk: number;
  acts: boolean;
  guard: boolean;
  /** Share of tasks a person approves, riskiest first. */
  human: number;
}
export interface Quality { step: number; correct: number; harm: number }

export const hardOnSmall = (small: number, routed = false) => (routed ? Math.max(0, small - EASY) : small * (1 - EASY));

export function qualityOf(s: Setting): Quality {
  const { stopped } = workOf(s);
  let error = (STEP_ERROR + SMALL_ERROR * hardOnSmall(s.small, s.routed)) * (s.grounded ? 1 : 2.5);
  if (s.check) error *= CHECK_MISS;
  // A step whose tool never answered is a guess.
  error = 1 - (1 - error) * (1 - (1 - s.toolOk) * TOOL_SHARE);
  const wrong = 1 - (1 - error) ** Math.min(s.steps, s.limit ?? Infinity);
  const covered = Math.min(1, s.human / RISKY);
  const planted = PLANTED * OBEYED * (s.guard ? 1 - GUARD_CATCH : 1);
  const harm = s.acts ? (wrong * RISKY * (1 - stopped) + planted) * (1 - HUMAN_CATCH * covered) : 0;
  return { step: 1 - error, correct: (1 - stopped) * (1 - wrong * (1 - HUMAN_CATCH * s.human)) * (1 - planted), harm };
}

/** For the labs: the chance that a chain of steps is still right after each one. */
export const CHECKS = {
  none: { name: "Nothing", catches: 0, extra: 0, note: "Every mistake is carried into the next step." },
  self: { name: "“Are you sure?”", catches: 0.2, extra: 1, note: "The same model, in the same conversation, mostly agrees with itself." },
  second: { name: "A second model", catches: 0.65, extra: 1, note: "A fresh look with a clear list of what to check. It still misses things." },
  rule: { name: "A rule", catches: 0.95, extra: 0, note: "Run the tests, compare the totals. Exact and nearly free, where a rule exists." },
} as const;
export type CheckKind = keyof typeof CHECKS;
export const chainOf = (steps: number, right: number, check: CheckKind) =>
  Array.from({ length: steps }, (_, i) => (1 - (1 - right) * (1 - CHECKS[check].catches)) ** (i + 1));

/** Tokens, in thousands, that each step sends. */
export type Keeping = "all" | "summary" | "notes";
export function promptSizes(steps: number, perStep: number, keep: Keeping): number[] {
  let history = 0;
  return Array.from({ length: steps }, () => {
    const size = FIXED + (keep === "notes" ? Math.min(history, Math.max(perStep, 4)) + (history ? 0.5 : 0) : history);
    history += perStep;
    // A summary replaces the past once it gets long.
    if (keep === "summary" && history > 20) history = 2;
    return size;
  });
}
