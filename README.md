# Loadbearing

Learn system design by breaking systems. A free Next.js site with 89 in-depth lessons, a live architecture playground with 33 kinds of component, AI agents included, and 32 graded challenges, 28 labs, 36 case studies, a glossary, a cheat sheet, a capacity estimator, six learning paths and nine mock interviews with a score. There is no backend and no account: progress is kept in the visitor's browser.

## Run it

```bash
npm install
npm run dev
```

| Command | Does |
| --- | --- |
| `npm test` | Tests the simulator, lab algorithms, estimator and share links |
| `npm run typecheck` | Generates route types, then runs TypeScript |
| `npm run lint` | ESLint |
| `npm run build` | Builds every page as static HTML |

When deploying anywhere other than Vercel, set `NEXT_PUBLIC_SITE_URL` so the sitemap and social images use the right address.

## Where things are

| Path | Contents |
| --- | --- |
| `content/lessons`, `content/cases` | Lesson and case study text, in Markdown |
| `src/lib/curriculum.ts` | The order of lessons and cases. A new file must be listed here |
| `src/lib/glossary.ts` | Glossary terms, one line each |
| `src/lib/paths.ts` | Learning paths, as lists of links. A link to nowhere fails the build |
| `src/lib/interviews.ts` | Mock interview questions, model answers and scoring. The tests check that every model answer earns 100 |
| `src/lib/sim/engine.ts` | The simulator, a pure function called ten times a second |
| `src/lib/sim/kinds.ts` | Capacity, latency and price of each component, and what may connect to what |
| `src/lib/sim/presets.ts` | The architectures shown in lessons and case studies |
| `src/lib/sim/agents.ts` | How often agents are right, what they cost, and how much harm they do |
| `src/lib/sim/concepts.ts` | One design per concept, shown in the playground and in lessons |
| `src/lib/sim/challenges.ts`, `challenges-more.ts`, `challenges-real.ts` | Playground challenges, the larger real systems, and their grading |
| `src/lib/sim/analyse.ts` | The stress test, cost breakdown and tidy layout |
| `src/lib/sim/build.ts` | Where a new part goes, and the one-click fixes in the advice |
| `src/components/playground` | The playground screen: canvas, parts list, controls, advice |
| `src/lib/sim/diagnose.ts` | Turns simulator state into plain-language advice |
| `src/lib/algos.ts`, `algos-more.ts` | Algorithms behind the labs |

## Writing content

Lessons are ordinary Markdown plus three special code blocks. A wrong name or a quiz without exactly one right answer fails the build.

````markdown
```sim cache-aside
Optional caption
```

```lab quorum
```

```quiz
Q: The question?
- A wrong answer
* The right answer
> Why it's right.
```
````

To add a lesson, create the file and add its name to `curriculum.ts`. To add a challenge, include a `start` that fails and a `solution` that passes. The tests check both.

## What the simulator is

Traffic is modelled as a flow, not as individual requests. Queueing delay uses a standard approximation for multi-server queues. Capacities and prices are rounded, illustrative figures chosen so that lessons are clear. Don't use them to size a real system.
