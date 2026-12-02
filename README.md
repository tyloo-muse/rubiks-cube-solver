# Rubik's Cube solver — make.fun bounty entry

Entry for make.fun's **"Build the best Rubik's Cube solver, 29 November 2026"**
(`rubiks-cube-solver-01-run-20261129`, deadline 2026-12-02 12:00 UTC, $175 USDC, 50 paid places).

## What it is

`main.ts` (run by Node 22 as `node /bot/main.ts`) reads 10 scrambled cubes
from `$MAKEFUN_INPUT_DIR/<id>/cube.txt` (default `/input`) and writes one
solution per cube to `$MAKEFUN_OUTPUT_DIR/<id>/solution.txt` (default
`/output`): space-separated moves in the half-turn metric (`U`, `U2`, `U'`, …).

## Search

The driver searches the three phase-one axes on both the cube and its inverse.
A reverse search from the phase-two subgroup builds an index of suffixes up to
seven moves long. Phase one joins forward paths to matching suffixes, and phase
two solves the remaining permutation. The index uses 16 subgroup symmetries
and is built once in memory for all ten cubes.

Each cube gets 5,000,000 units across the search frames. A unit is a search
call or an inspected suffix record. Every answer is replayed on the original
facelets. The kit's original two-phase solver supplies a bounded fallback.

The budget was trimmed from 8,000,000 to 5,000,000 units per cube before
submission: on the official practice set and on a second independent
ten-cube draw, the 5M version produced byte-identical solutions and the
same scores as the 8M version (practice 828,887; second draw 766,466),
while cutting local wall time from ~30 s to ~20 s (Node v24, shared VM).

## Practice verification

| Entry | Official score | Solved | Wall time |
|---|---:|---:|---:|
| Kit house baseline | 564,967 | 10/10 | 1.393 s |
| Improved entry, run 1 | 828,887 | 10/10 | 16.270 s |
| Improved entry, run 2 | 828,887 | 10/10 | 16.233 s |

Lengths in instance order were 16, 17, 16, 15, 17, 16, 16, 18, 18, 17
(mean 16.6). Both fresh processes produced byte-identical output files.
Timing used Windows Node v22.23.4 pinned to one logical CPU. The highest
practice working set was 142.1 MiB. An independent ten-cube draw from the
kit generator scored 805,768 in 17.635 s.

## Source and attribution

- `main.ts` reads the input, budgets the search, verifies moves, and writes the answers.
- `min2phase.mjs` includes the adapted min2phase.js engine, its upstream revision and MIT notice, and the suffix search.
- `cube.mjs` and `twophase.mjs` are the kit's MIT-licensed cubie model and two-phase solver. See `NOTICE` for the cubejs attribution and `LICENSE` for the repository licence.

## Submission

This directory is the entry. It lives in a public repo created after the
bounty opened, at one commit, with `.makefun/owner.json` naming the payout
wallet, and is submitted with the kit CLI (`node cli/makefun.mjs`). The
transcript bundle of the agent sessions that built the entry is optional
for this bounty — `bundle` is marked not required in the requirements —
but it is the proof the entry is the entrant's own agent's work.
