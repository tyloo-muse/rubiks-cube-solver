# v11-fast20 — deterministic two-phase solver

Entry: `node main.ts` on Node 22 (Node 22.16 locally: `node --experimental-strip-types main.ts`). No third-party dependencies. Input and output default to /input and /output. Local tests may override them with MAKEFUN_INPUT_DIR and MAKEFUN_OUTPUT_DIR.

Derived from v11; retains all pruning masks, runtime-generated radius-7 phase-2 reverse ball, six directions, single and double pre-moves, and bounded initial and fallback searches. Only the deterministic per-search budgets changed: no pre-move 4,000,000 -> 1,800,000; single pre-move 1,500,000 -> 600,000; double pre-move 250,000/65,000 -> 100,000/25,000. No time-based stopping, reference pars, network, or stored test answers. All accepted solutions are replay-verified. Original MIT notices and owner configuration retained.

Local measurements: Node 22.16.0, each execution pinned to one logical CPU using taskset; four separate sets ran in parallel on distinct CPUs. Official checker used for scores. All outputs were byte-identical between runs, 40/40 distinct cubes solved.

| Set | Score | Run 1 | Run 2 | Peak RSS (KiB), max of both |
|---|---:|---:|---:|---:|
| Practice | 792523 | 18.95 s | 17.23 s | 211448 |
| Extra | 843166 | 16.96 s | 16.19 s | 209364 |
| Holdout 1 | 769105 | 18.49 s | 18.97 s | 195456 |
| Holdout 2 | 760371 | 19.25 s | 18.96 s | 209592 |

Average score: 791291.25. Compared with the historical v11 average 805982.5, score falls about 1.82%. All eight measured executions were below 20 seconds. These are existing development test sets, not fresh blind tests; no official sandbox verification. Timing and coverage on unknown inputs are not guaranteed. If all bounded fallback searches fail, the program emits an empty solution (not observed in these tests).
