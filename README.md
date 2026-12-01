# Rubik's Cube solver — make.fun bounty entry

Entry for make.fun's **"Build the best Rubik's Cube solver, 29 November 2026"**
(`rubiks-cube-solver-01-run-20261129`, deadline 2026-12-02 12:00 UTC, $175 USDC, 50 paid places).

## What it is

`main.ts` (run by Node 22 as `node /bot/main.ts`) reads 10 scrambled cubes
from `$MAKEFUN_INPUT_DIR/<id>/cube.txt` (default `/input`) and writes one
solution per cube to `$MAKEFUN_OUTPUT_DIR/<id>/solution.txt` (default
`/output`): space-separated moves in the half-turn metric (`U`, `U2`, `U'`, …).

## How it works

The two-phase search is the kit's baseline (`twophase.mjs` / `cube.mjs`,
Herbert Kociemba's algorithm as cubejs 1.3.2 implements it, MIT — see
`NOTICE`). The house baseline stops at its first solution of at most 22
moves; on 16–18-move scrambles (par 14–16) that scores only ~558,000 /
1,000,000. This entry's driver (`main.ts`, written for this bounty) does two
deterministic things on top of it:

1. **Whole-cube rotations.** Two-phase treats the U/D axis specially, so the
   same cube viewed from each of its 24 orientations yields 24 genuinely
   different solutions. Moves found for a rotated cube are conjugated back
   (both conjugation directions are tried; the one that replays to a solved
   cube wins) and verified by replaying them on the original cube.
2. **A fixed node budget.** Instead of stopping at the first solution, the
   search keeps looking for shorter ones until 1,250,000 search nodes are
   spent per orientation. The search counts nodes, never the clock, so two
   runs write byte-identical outputs.

## Measured results (kit practice set, local run)

| | solution lengths (moves) | score / 1,000,000 | time |
|---|---|---|---|
| house baseline (first ≤22) | 22 × 10 | ~558,000 | ~2 s |
| this entry | 16, 19, 20, 20, 19, 20, 20, 19, 20, 20 (avg 19.3) | **~671,000** | ~20 s |

Scoring per cube is `200 + 800·min(1, par/moves)²` (par = scramble length − 2).
Every solution was verified by replaying it on its cube with the kit's own
checker model; two runs of the program produce byte-identical
`solution.txt` files — run
`MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts`
twice and `diff -r` the outputs.

## Layout

- `main.ts` — the entry program (my own code for this bounty).
- `cube.mjs`, `twophase.mjs` — the kit's baseline two-phase solver (MIT).
- `LICENSE` — MIT licence for this repository.
- `NOTICE` — provenance of `cube.mjs` / `twophase.mjs` (cubejs 1.3.2, MIT).

## Submission (not done — needs the user)

This directory is the entry only; nothing has been submitted. To submit, the
user needs: a GitHub account (the entry must live in a public repo created
after the bounty opened, at one commit, with `.makefun/owner.json` naming
the payout wallet), a make.fun account / Solana wallet (sign-in and entry
signature via the kit CLI, `node cli/makefun.mjs`), and the transcript
bundle of the agent sessions that built the entry (optional for this bounty
— `bundle` is marked not required in the requirements — but it is the proof
the entry is the entrant's own agent's work).
