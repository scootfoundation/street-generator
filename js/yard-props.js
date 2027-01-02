// What stands in industrial yards: fences, gates, pallets, goods, drums, tanks, skips and a forklift. Each faces +z with its
// foot at y = 0; fences and gates run along x. None is made before a street asks for it. 'tint' takes the colour of each copy.
import { Bld } from './geoms.js';
import { whenAsked } from './when-asked.js';

const STEEL = '#9aa0a1',
  GALV = '#aeb3b2',
  BLACK = '#25282a',
  WOOD = '#a98d66',
  OLDWOOD = '#8f8371',
  RUBBER = '#161718';

const one = (B, m = 'plain') => [{ g: B.geo(), m }];

/** one timber pallet, 1.2 by 1 m, its underside at y */
function pallet(B, x, y, z, fine, col = WOOD) {
  if (!fine) return B.box(x, y + 0.07, z, 1.2, 0.14, 1, col);
  for (const a of [-0.55, 0, 0.55]) B.box(x + a, y + 0.06, z, 0.1, 0.09, 1, col);
  for (let i = 0; i < 6; i++) B.box(x, y + 0.126, z - 0.45 + i * 0.18, 1.2, 0.02, 0.11, col);
  for (const c of [-0.44, 0, 0.44]) B.box(x, y + 0.01, z + c, 1.2, 0.02, 0.1, col);
}

const MODELS = {
  /** 3 m of steel rails with upright bars, 1.8 m high */
  barfence(fine) {
    const B = new Bld();
    for (const y of [0.18, 1.68]) B.box(0, y, 0, 3, 0.04, 0.04, BLACK);
    B.box(-1.5, 0.92, 0, 0.065, 1.84, 0.065, BLACK);
    const n = fine ? 24 : 12;
    for (let i = 1; i < n; i++) B.box(-1.5 + (3 * i) / n, 0.93, 0, 0.02, 1.7, 0.02, BLACK);
    return one(B);
  },
  /** 3 m of welded mesh on round posts, with three strands of barbed wire leaning out, 2.3 m high */
  wirefence(fine) {
    const B = new Bld();
    B.tube([-1.5, 0, 0], [-1.5, 2, 0], 0.03, GALV, fine ? 7 : 4).tube([-1.5, 2, 0], [-1.5, 2.32, 0.24], 0.02, GALV, 4);
    for (const y of [0.1, 1.98]) B.box(0, y, 0, 3, 0.03, 0.03, GALV);
    const n = fine ? 30 : 10,
      m = fine ? 12 : 4;
    for (let i = 1; i < n; i++) B.box(-1.5 + (3 * i) / n, 1.04, 0, 0.006, 1.88, 0.006, GALV);
    for (let i = 1; i < m; i++) B.box(0, 0.1 + (1.88 * i) / m, 0, 3, 0.006, 0.006, GALV);
    for (let i = 1; i < 4; i++) B.box(0, 2 + i * 0.1, i * 0.075, 3, 0.008, 0.008, GALV);
    return one(B);
  },
  /** a gate that slides along its fence: 6.5 m */
  yardgate(fine) {
    const B = new Bld();
    for (const y of [0.2, 1.75]) B.box(0, y, 0, 6.5, 0.07, 0.06, BLACK);
    for (const x of [-3.22, -1.1, 1.1, 3.22]) B.box(x, 0.97, 0, 0.07, 1.6, 0.06, BLACK);
    const n = fine ? 52 : 26;
    for (let i = 1; i < n; i++) B.box(-3.25 + (6.5 * i) / n, 0.97, 0, 0.02, 1.5, 0.02, BLACK);
    for (const x of [-2.6, 2.6]) B.tube([x, 0.08, -0.03], [x, 0.08, 0.03], 0.075, STEEL, 10);
    B.box(0, 0.015, 0, 6.8, 0.03, 0.05, STEEL);
    return one(B);
  },
  /** empty pallets, one stack tall and one low */
  pallets(fine) {
    const B = new Bld();
    for (let i = 0; i < 11; i++) pallet(B, -0.66 + (i % 3) * 0.012, i * 0.145, (i % 2) * 0.02, fine, i % 4 ? WOOD : OLDWOOD);
    for (let i = 0; i < 5; i++) pallet(B, 0.68 - (i % 2) * 0.02, i * 0.145, 0.03 - (i % 3) * 0.02, fine, i % 3 ? OLDWOOD : WOOD);
    return one(B);
  },
  /** goods on pallets, two high and three along, under stretched film */
  goods(fine) {
    const B = new Bld(),
      F = new Bld();
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < (i === 1 ? 1 : 2); j++) {
        const x = (i - 1) * 1.32,
          y = j * 1.28;
        pallet(B, x, y, 0, fine);
        F.box(x, y + 0.7, 0, 1.14, 1.1, 0.96, j ? '#f4f4f2' : '#dcdcd8');
        if (fine) for (const h of [0.42, 0.7, 0.98]) F.box(x, y + h, 0, 1.15, 0.012, 0.97, '#b7b9b8');
      }
    return [
      { g: B.geo(), m: 'plain' },
      { g: F.geo(), m: 'tint' },
    ];
  },
  /** four steel drums on a pallet */
  drums(fine) {
    const B = new Bld(),
      F = new Bld();
    pallet(B, 0, 0, 0, fine);
    for (const x of [-0.3, 0.3])
      for (const z of [-0.26, 0.26]) {
        F.tube([x, 0.14, z], [x, 1.02, z], 0.285, '#ffffff', fine ? 16 : 8);
        if (fine) for (const y of [0.15, 0.43, 0.72, 1.01]) F.tube([x, y, z], [x, y + 0.02, z], 0.295, '#d8d8d8', 16);
      }
    return [
      { g: B.geo(), m: 'plain' },
      { g: F.geo(), m: 'tint' },
    ];
  },
  /** a thousand litre tank in a cage */
  cagetank(fine) {
    const B = new Bld();
    pallet(B, 0, 0, 0, false, '#5b5f61');
    B.box(0, 0.65, 0, 1.14, 0.98, 0.94, '#e3e5df').tube([0, 1.14, 0], [0, 1.18, 0], 0.11, '#9c2f25', 10);
    for (const y of [0.3, 0.6, 0.9, 1.15]) {
      for (const s of [-1, 1]) B.box(0, y, s * 0.49, 1.2, 0.02, 0.02, GALV).box(s * 0.59, y, 0, 0.02, 0.02, 1, GALV);
    }
    const n = fine ? 8 : 4;
    for (let i = 0; i <= n; i++) for (const s of [-1, 1]) B.box(-0.59 + (1.18 * i) / n, 0.64, s * 0.49, 0.018, 1.02, 0.018, GALV).box(s * 0.59, 0.64, -0.49 + (0.98 * i) / n, 0.018, 1.02, 0.018, GALV);
    return one(B);
  },
  /** an open steel skip, 3.6 m */
  skip() {
    const B = new Bld(),
      lean = 0.42,
      y = [0.12, 1.25];
    for (const s of [-1, 1]) {
      B.box(0, 0.69, s * 0.86, 3.2, 1.14, 0.05, '#ffffff');
      B.box(s * 1.62, 0.69, 0, 0.05, 1.2, 1.74, '#ffffff', 0, 0, -s * lean);
      for (const x of [-0.9, 0, 0.9]) B.box(x, 0.69, s * 0.9, 0.09, 1.1, 0.06, '#e2e2e2');
      B.box(0, y[1], s * 0.87, 3.7, 0.08, 0.09, '#e8e8e8').box(s * 1.86, y[1], 0, 0.09, 0.08, 1.8, '#e8e8e8');
      for (const x of [-1, 1]) B.tube([x, 0.95, s * 0.86], [x, 0.95, s * 1], 0.05, '#555555', 8);
    }
    B.box(0, y[0], 0, 2.8, 0.06, 1.72, '#8d8d8d');
    for (const [x, z, a] of [[-0.8, 0.2, 0.4], [0.1, -0.3, 1.1], [0.7, 0.25, 0.2], [-0.2, 0.3, 2]]) B.box(x, 0.95, z, 0.9, 0.16, 0.5, '#8a7a66', 0.2, a, 0.15);
    return [{ g: B.geo(), m: 'tint' }];
  },
  /** steel sections and pipe on bearers, 6 m along x */
  lengths(fine) {
    const B = new Bld();
    for (const x of [-2.2, 0, 2.2]) B.box(x, 0.06, 0, 0.12, 0.12, 1.7, OLDWOOD).box(x, 0.5, -0.38, 0.1, 0.08, 0.8, OLDWOOD);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) B.box((i % 2) * 0.12, 0.21 + j * 0.17, -0.7 + i * 0.15, 6, 0.14, 0.12, j ? '#75604f' : '#6a5748');
    for (let j = 0; j < 3; j++) for (let i = 0; i < 5 - j; i++) B.tube([-3, 0.21 + j * 0.15, 0.15 + (i + j / 2) * 0.17], [3, 0.21 + j * 0.15, 0.15 + (i + j / 2) * 0.17], 0.08, GALV, fine ? 10 : 6);
    return one(B);
  },
  /** a counterbalance forklift, forks at +z */
  forklift(fine) {
    const B = new Bld(),
      F = new Bld();
    F.box(0, 0.72, -0.35, 1.08, 0.62, 1.5, '#ffffff').box(0, 0.78, -1.1, 1.06, 0.82, 0.42, '#ffffff').box(0, 0.5, 0.5, 1, 0.3, 0.4, '#ffffff');
    B.box(0, 1.1, -0.45, 0.5, 0.14, 0.5, BLACK).box(0, 1.4, -0.7, 0.48, 0.5, 0.1, BLACK, -0.12);
    for (const s of [-1, 1]) {
      B.tube([s * 0.48, 0.9, 0.42], [s * 0.44, 2.1, 0.02], 0.03, BLACK, 6).tube([s * 0.48, 1.1, -1.05], [s * 0.44, 2.1, -0.85], 0.03, BLACK, 6);
      B.box(s * 0.27, 1.2, 0.85, 0.08, 2.2, 0.12, '#2f3234').box(s * 0.3, 0.1, 1.5, 0.12, 0.045, 1.1, '#3c3f41').box(s * 0.3, 0.4, 0.96, 0.12, 0.62, 0.04, '#3c3f41');
      for (const [z, r] of [[0.52, 0.34], [-0.95, 0.27]]) {
        B.tube([s * 0.36, r, z], [s * 0.57, r, z], r, RUBBER, fine ? 16 : 9).tube([s * 0.56, r, z], [s * 0.58, r, z], r * 0.5, '#c9c9c4', 10);
      }
    }
    for (let i = 0; i < 6; i++) B.box(0, 2.11, -0.8 + i * 0.16, 0.9, 0.03, 0.04, BLACK);
    B.box(0, 0.62, 0.95, 0.95, 0.06, 0.05, '#2f3234').box(0, 2.28, 0.85, 0.62, 0.06, 0.1, '#2f3234').tube([0, 1, 0.35], [0, 1.3, 0.1], 0.02, BLACK, 6);
    return [
      { g: B.geo(), m: 'plain' },
      { g: F.geo(), m: 'tint' },
    ];
  },
};

/** adds every model to P, each with a lighter one under the same name with _lo */
export function yardProps(P) {
  for (const k in MODELS) for (const fine of [true, false]) whenAsked(P, k + (fine ? '' : '_lo'), () => MODELS[k](fine));
}
