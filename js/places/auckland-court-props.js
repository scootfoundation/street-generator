// Models for the shared gardens in auckland-courts.js: swings, a climbing frame with a slide, a picnic table, a raised bed and a shed.
// Metres. Each stands on y = 0, its length along z.
import { Bld } from '../geoms.js';

const LOG = '#8b7355';
const WOOD = '#93795a';
const STEEL = '#8b9194';
const ROPE = '#3d3f40';

/** two seats under a timber frame 3.4 m long */
function swings() {
  const B = new Bld();
  const top = 2.25;
  B.tube([0, top, -1.7], [0, top, 1.7], 0.055, STEEL, 10);
  for (const z of [-1.7, 1.7]) for (const s of [-1, 1]) B.tube([s * 0.95, 0, z * 1.06], [0, top + 0.06, z], 0.06, LOG, 8);
  for (const [z, lean] of [
    [-0.75, 0.28],
    [0.75, -0.1],
  ]) {
    for (const e of [-0.22, 0.22]) B.tube([0, top, z + e], [lean * 1.7, 0.5, z + e], 0.009, ROPE, 5);
    B.box(lean * 1.7, 0.48, z, 0.18, 0.035, 0.5, '#26282a');
  }
  return B.geo();
}

/** a deck with a roof, a slide on one side and a ladder on the other */
function playframe() {
  const B = new Bld();
  for (const x of [-0.6, 0.6]) for (const z of [-0.6, 0.6]) B.tube([x, 0, z], [x, 2.5, z], 0.055, LOG, 8);
  B.box(0, 1.2, 0, 1.3, 0.06, 1.3, WOOD);
  for (const x of [-0.6, 0.6]) for (let k = 0; k < 7; k++) B.box(x, 1.55, -0.54 + k * 0.18, 0.025, 0.66, 0.1, k % 2 ? '#7e6a4f' : WOOD);
  for (const s of [-1, 1]) B.box(s * 0.36, 2.72, 0, 0.9, 0.035, 1.5, '#56685c', 0, 0, -s * 0.6);
  const a = Math.atan2(1.12, 2.3);
  B.box(0, 0.65, 1.78, 0.5, 0.03, 2.6, '#a9afb0', a);
  for (const x of [-0.26, 0.26]) B.box(x, 0.73, 1.78, 0.03, 0.17, 2.6, '#8f5a3c', a);
  for (const x of [-0.25, 0.25]) B.tube([x, 0, -1.15], [x, 1.25, -0.65], 0.03, LOG, 6);
  for (let k = 1; k < 5; k++) B.tube([-0.25, k * 0.25, -1.15 + k * 0.1], [0.25, k * 0.25, -1.15 + k * 0.1], 0.02, LOG, 6);
  return B.geo();
}

/** 2 m long, with a bench fixed on each side */
function picnictable() {
  const B = new Bld();
  for (let k = 0; k < 5; k++) B.box(-0.3 + k * 0.15, 0.74, 0, 0.138, 0.04, 2, k % 2 ? WOOD : '#8a7153');
  for (const s of [-1, 1]) for (const e of [-0.075, 0.075]) B.box(s * 0.72 + e, 0.44, 0, 0.138, 0.04, 2, '#8a7153');
  for (const z of [-0.7, 0.7]) {
    B.box(0, 0.4, z, 1.6, 0.09, 0.045, WOOD);
    B.box(0, 0.69, z, 0.72, 0.09, 0.045, WOOD);
    for (const s of [-1, 1]) B.tube([s * 0.6, 0, z + 0.04], [s * 0.26, 0.72, z + 0.04], 0.04, WOOD, 4);
  }
  return B.geo();
}

/** 1.1 by 3 m, of sleepers, filled with soil */
function vegbed() {
  const B = new Bld();
  for (const s of [-1, 1]) {
    B.box(s * 0.53, 0.2, 0, 0.07, 0.4, 3, '#7d684d');
    B.box(0, 0.2, s * 1.47, 1, 0.4, 0.07, '#857055');
  }
  B.box(0, 0.17, 0, 1, 0.34, 2.9, '#3b2e22');
  return B.geo();
}

/** 2.2 by 3 m, cedar boards, with an iron roof to one side */
function gardenshed() {
  const B = new Bld();
  for (const s of [-1, 1]) for (let k = 0; k < 20; k++) B.box(s * 1.05, 1.05, -1.42 + k * 0.15, 0.04, 2.1, 0.138, ['#8a6a4a', '#7e6044', '#94734f'][(k * 7) % 3]);
  for (const s of [-1, 1]) for (let k = 0; k < 14; k++) B.box(-0.98 + k * 0.15, 1.05, s * 1.48, 0.138, 2.1, 0.04, ['#8a6a4a', '#7e6044', '#94734f'][(k * 5) % 3]);
  B.box(0, 2.24, 0, 2.5, 0.05, 3.4, '#5d6668', 0, 0, 0.1);
  for (let k = 0; k < 16; k++) B.box(0, 2.275, -1.6 + k * 0.213, 2.5, 0.03, 0.05, '#687173', 0, 0, 0.1);
  B.box(1.08, 0.98, 0.5, 0.04, 1.9, 0.85, '#4b5a50');
  B.box(1.08, 1.4, -0.7, 0.03, 0.6, 0.8, '#20262a');
  return B.geo();
}

export function courtProps(P) {
  const one = g => [{ g, m: 'plain' }];
  P.swings = one(swings());
  P.playframe = one(playframe());
  P.picnictable = one(picnictable());
  P.vegbed = one(vegbed());
  P.gardenshed = one(gardenshed());
}
