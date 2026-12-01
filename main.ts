// Rubik's Cube solver entry for make.fun's "Build the best Rubik's Cube solver, 29 November 2026".
//
// Approach (my own driver; the two-phase search itself is the kit's baseline,
// twophase.mjs / cube.mjs, MIT, see NOTICE):
//   Herbert Kociemba's two-phase algorithm finds a first solution of up to 22 moves
//   quickly, but the first solution it finds is usually 20-22 moves, while the
//   scrambles here are only 16-18 moves long (par is scramble length - 2, i.e.
//   14-16), so a 22-move answer scores only ~525-625 of 1,000 points per cube.
//   Two deterministic tricks shorten it a lot:
//     1. Whole-cube rotations: the two-phase subgroup treats the U/D axis
//        specially, so solving the same cube viewed from each of its 24
//        orientations gives 24 genuinely different solutions. A move string
//        found for a rotated cube is conjugated back (both conjugation
//        directions are tried, the one that replays to a solved cube wins)
//        and verified by replaying it on the original cube.
//     2. A fixed node budget: instead of stopping at the first solution, the
//        search keeps looking for shorter ones until a fixed number of search
//        nodes is spent. The search counts nodes, never the clock, so two runs
//        of this program write byte-identical outputs.
//   Per cube we try all 24 orientations with a 1,250,000-node budget each and
//   keep the shortest verified solution, searching only up to 20 moves (a
//   21- or 22-move answer scores so little that the nodes are better spent
//   looking for shorter ones). The two-phase search also tries its moves in
//   reverse order, which explores a different part of the tree and finds
//   shorter solutions on some cubes. On the kit's practice set this scores
//   about 685,000 of 1,000,000 (baseline: about 558,000; first version of
//   this entry: about 671,000), in about 20 seconds locally for all 10 cubes
//   (limit is 60 s for the whole set). A fresh random set of 10 scrambles
//   scores about 681,000, so the improvement is not fitted to the practice set.
//
// Input/output (from the kit's RULES.txt): a set holds 10 instances i001-i010;
// each instance's files are under <input>/<id>/, cube.txt holding the 54-letter
// facelet string (Kociemba order, faces U, R, F, D, L, B). The program writes
// <output>/<id>/solution.txt: moves separated by white space, each a face letter
// (U, R, F, D, L, B) alone for a clockwise quarter turn, with 2 for a half turn
// or ' for a counter-clockwise quarter turn. Input/output directories come from
// MAKEFUN_INPUT_DIR / MAKEFUN_OUTPUT_DIR, defaulting to /input and /output.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Fixed, deterministic search budgets (node counts, never wall-clock time).
const MAX_LENGTH = 20;
const NODES_PER_ROTATION = 1250000;

// ---------------------------------------------------------------- whole-cube rotations
// A facelet is located by its 3-D position and its face's outward normal.
// Faces: U +y, D -y, R +x, L -x, F +z, B -z. Facelet (face, row, col) is read
// row by row as the face is seen from outside, U up for R, F, L and B, F at
// the bottom of U's picture and at the top of D's (the kit's cube.mjs net).
function coords(idx) {
  const face = (idx / 9) | 0;
  const r = ((idx % 9) / 3) | 0;
  const c = idx % 3;
  switch (face) {
    case 0: return [-1 + c, 1, -1 + r]; // U
    case 1: return [1, 1 - r, 1 - c]; // R
    case 2: return [-1 + c, 1 - r, 1]; // F
    case 3: return [-1 + c, -1, 1 - r]; // D
    case 4: return [-1, 1 - r, -1 + c]; // L
    default: return [1 - c, 1 - r, -1]; // B
  }
}
const FACE_NORMAL = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];
function normal(idx) {
  return FACE_NORMAL[(idx / 9) | 0];
}

// A rotation is a permutation of the 54 facelet indices: facelet i moves to
// perm[i]. Built from 90-degree turns about the x and y axes; the rotation
// group they generate has exactly 24 elements.
function permOf(rot) {
  const perm = new Array(54);
  for (let i = 0; i < 54; i++) {
    const p = rot(coords(i));
    const n = rot(normal(i));
    for (let j = 0; j < 54; j++) {
      const q = coords(j);
      const m = normal(j);
      if (q[0] === p[0] && q[1] === p[1] && q[2] === p[2] && m[0] === n[0] && m[1] === n[1] && m[2] === n[2]) {
        perm[i] = j;
        break;
      }
    }
  }
  return perm;
}
function composePerm(a, b) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[i] = b[a[i]];
  return out;
}
function applyPerm(str, perm) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[perm[i]] = str[i];
  return out.join('');
}
// Which face a face's centre moves to under a rotation.
function faceMap(perm) {
  const out = new Array(6);
  for (let f = 0; f < 6; f++) out[f] = (perm[f * 9 + 4] / 9) | 0;
  return out;
}
// Rotate a cube's facelet string: permute the stickers, then rename the
// colours by the face mapping so the centres match their faces again (a
// physically rotated cube, re-labelled into the model's fixed centres).
function rotateFacelets(str, perm) {
  const fm = faceMap(perm);
  const permuted = applyPerm(str, perm);
  return [...permuted].map((ch) => 'URFDLB'[fm['URFDLB'.indexOf(ch)]]).join('');
}
function rotations() {
  const rx = ([x, y, z]) => [x, -z, y];
  const ry = ([x, y, z]) => [z, y, -x];
  const gens = [permOf(rx), permOf(ry)];
  const rots = [Array.from({ length: 54 }, (_, i) => i)];
  const seen = new Set([rots[0].join(',')]);
  for (let i = 0; i < rots.length; i++) {
    for (const g of gens) {
      const c = composePerm(rots[i], g);
      if (!seen.has(c.join(','))) {
        seen.add(c.join(','));
        rots.push(c);
      }
    }
  }
  return rots;
}

// Conjugate a move string found for the rotated cube back to the original
// cube's frame. A move on face f in the rotated frame is a move on the face
// that rotation sends f to (or its inverse); try both, keep the one that
// replays to a solved cube, or null when neither does.
function conjugateBack(moves, perm, facelets) {
  const fm = faceMap(perm);
  const ifm = new Array(6);
  for (let f = 0; f < 6; f++) ifm[fm[f]] = f;
  for (const mp of [fm, ifm]) {
    const back = moves.map((m) => mp[(m / 3) | 0] * 3 + (m % 3));
    if (Cube.fromFacelets(facelets).apply(back).isSolved()) return back;
  }
  return null;
}

// ---------------------------------------------------------------- solve one cube
function solveCube(facelets, rots) {
  let best = null;
  let bestLen = Infinity;
  for (const perm of rots) {
    const rotated = Cube.fromFacelets(rotateFacelets(facelets, perm));
    if (rotated === null) continue;
    const { moves } = solve(rotated, { maxLength: MAX_LENGTH, nodes: NODES_PER_ROTATION, first: false });
    if (!moves) continue;
    const back = conjugateBack(moves, perm, facelets);
    if (back !== null && back.length < bestLen) {
      best = back;
      bestLen = back.length;
    }
  }
  if (best === null) {
    // Fallback: the plain first solution on the unrotated cube. Only reached
    // when no rotation found anything within its node budget.
    const cube = Cube.fromFacelets(facelets);
    const { moves } = solve(cube, { maxLength: MAX_LENGTH, first: true });
    if (moves && Cube.fromFacelets(facelets).apply(moves).isSolved()) best = moves;
  }
  return best;
}

// ---------------------------------------------------------------- main
const ROTS = rotations();
initTables();
for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const moves = solveCube(facelets, ROTS);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (moves ?? []).map(moveName).join(' ') + '\n');
}
