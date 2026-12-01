// Deterministic two-phase solver; derived from the supplied MIT baseline.
// Three axes, original and inverse states, fixed work budgets, and pre-moves.
// Only input facelets are used. No clock, reference pars, or stored test data.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve, lower1 } from './twophase.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';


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
function inverse(cube) {
  const c = new Cube();
  for(let i=0;i<8;i++){c.cp[cube.cp[i]]=i;c.co[cube.cp[i]]=(3-cube.co[i])%3;}
  for(let i=0;i<12;i++){c.ep[cube.ep[i]]=i;c.eo[cube.ep[i]]=cube.eo[i];}
  return c;
}
function invertMoves(moves) {return moves.slice().reverse().map(m=>m-m%3+2-m%3);}
function normalize(moves) {
  const out=[];
  for(const m of moves) {
    const f=(m/3)|0; let i=out.length-1;
    while(i>=0 && ((out[i]/3)|0)===(f+3)%6) i--;
    if(i>=0 && ((out[i]/3)|0)===f) {
      const power=(out[i]%3+m%3+2)%4;
      if(power===0) out.splice(i,1); else out[i]=f*3+power-1;
    } else out.push(m);
  }
  return out;
}
function solveCube(facelets, rots) {
  const cube=Cube.fromFacelets(facelets);
  let best=null;
  const fallback=solve(cube,{maxLength:26,nodes:2000000,first:true}).moves;
  if(fallback && cube.clone().apply(fallback).isSolved()) best=fallback;
  const inv=inverse(cube).toFacelets();
  const axes=[]; const seen=new Set();
  for(const perm of rots) {const f=faceMap(perm).indexOf(0)%3;if(!seen.has(f)){seen.add(f);axes.push(perm);}}
  const tasks=[];
  for(const perm of axes) for(const reverse of [false,true]) {
    const source=reverse?inv:facelets;
    const rotated=Cube.fromFacelets(rotateFacelets(source,perm));
    tasks.push({perm,reverse,source,rotated});
  }
  function attempt(task, pre, budget, cached=null) {
    const {perm,reverse,source,rotated}=task;
    let state=rotated;
    if(cached)state=cached;else if(pre.length){state=new Cube().apply(pre);state.cornerMultiply(rotated).edgeMultiply(rotated);}
    const maxLength=Math.min(20,best?best.length-1:20)-pre.length;
    const {moves}=solve(state,{maxLength,nodes:budget,target:14-pre.length});
    if(!moves)return;
    let back=conjugateBack(normalize(moves.concat(pre)),perm,source);
    if(back && reverse)back=invertMoves(back);
    if(back && (!best || back.length<best.length) && cube.clone().apply(back).isSolved())best=back;
  }
  for(const task of tasks){attempt(task,[],1800000);if(best && best.length<=14)return best;}
  for(const m of [3,5,6,8,12,14,15,17]) for(const task of tasks){attempt(task,[m],600000);if(best && best.length<=14)return best;}
  if(best && best.length>=17) {
    const candidates=[];
    const sides=[3,5,6,8,12,14,15,17];
    for(const m of sides) for(let n=0;n<18;n++) {
      const f=(m/3)|0,g=(n/3)|0;
      if(f===g || (f%3===g%3 && sides.includes(n) && f>g))continue;
      for(const task of tasks){
        const pre=[m,n];
        const state=new Cube().apply(pre);state.cornerMultiply(task.rotated).edgeMultiply(task.rotated);
        candidates.push({task,pre,state,h:lower1(state),budget:sides.includes(n)?100000:25000});
      }
    }
    candidates.sort((a,b)=>a.h-b.h);
    for(const c of candidates){attempt(c.task,c.pre,c.budget,c.state);if(best && best.length<=16)return best;}
  }
  // Only reached on a failed initial sweep: reserve bounded fallback work.
  if(!best){
    for(const task of tasks){
      const result=solve(task.rotated,{maxLength:26,nodes:2000000,first:true}).moves;
      if(!result)continue;
      let back=conjugateBack(normalize(result),task.perm,task.source);
      if(back && task.reverse)back=invertMoves(back);
      if(back && cube.clone().apply(back).isSolved()){best=back;break;}
    }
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
