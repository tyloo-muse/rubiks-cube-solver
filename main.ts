import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName, parseMoves } from './cube.mjs';
import { Search } from './min2phase.mjs';
import { solve as baselineSolve } from './twophase.mjs';

const input = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Count recursive search calls and inspected suffix records across all six
// search frames. Each cube gets an independent, deterministic budget.
const WORK_PER_CUBE = 5_000_000;

function solveCube(facelets) {
  const cube = Cube.fromFacelets(facelets);
  if (!cube) throw new Error('Invalid facelet string');
  if (cube.isSolved()) return [];

  const result = new Search().solution(facelets, 22, WORK_PER_CUBE);
  const moves = result === null ? null : parseMoves(result);
  if (moves && cube.clone().apply(moves).isSolved()) return moves;

  // Keep an independent replay-checked fallback for a search with no answer.
  const fallback = baselineSolve(cube, { maxLength: 30, nodes: 3_000_000, first: true }).moves;
  if (fallback && cube.clone().apply(fallback).isSolved()) return fallback;
  throw new Error('Search budgets exhausted without a verified solution');
}

for (const id of readdirSync(input).sort()) {
  const facelets = readFileSync(join(input, id, 'cube.txt'), 'utf8').trim();
  const moves = solveCube(facelets);
  const dir = join(output, id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'solution.txt'), moves.map(moveName).join(' ') + '\n');
}
