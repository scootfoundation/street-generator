// The older commercial buildings of central Auckland, 1900s to 1930s, two to nine storeys: piers that run up between bays of
// windows, sunk panels under each window, a course over the shops, a deep cornice and a parapet. Plastered or face brick.
// Written for Queen Street, High Street and the blocks by Britomart. No renderer in here.
import { brick, paint, under } from '../matter.js';
import { archway } from '../solids.js';
import { sunk } from './auckland-fronts.js';
import { H, WHITE, pick } from './auckland-kit.js';

const PLASTER = H(['#e2dccb', '#d8cfbb', '#cfc9bc', '#dcd8ce', '#c4bfb2', '#d5c8ac', '#b9b8b0', '#e6e2d8']);
const BRICK = H(['#8a5140', '#7d4a3c', '#93604a', '#6f4438']);
const DRESSING = H(['#dfd8c6', '#d3cbb8', '#e4dfd2']);
const FRAME = H(['#2c2f30', '#3b3a36', '#454f4b']);
const BAY = 4.1;
const OUT = 0.2; // how far the piers stand out

/** works out the building: heights, wall and trim, and the functions that draw a street front and a back wall */
export function oldBuilding(o, K, { q, at, rnd, Y }) {
  const { quad, inst, reveal, mould, rim, gable, box } = K;
  const inBrick = rnd() < 0.36;
  const tone = pick(rnd, inBrick ? BRICK : PLASTER);
  const lay = c => brick({ r: rnd, tone: c, scan: 'brick_r', age: 'fresh' });
  const wall = inBrick ? lay(tone) : { m: 'plaster_fresh', c: paint(tone) };
  const trim = paint(inBrick || rnd() < 0.5 ? pick(rnd, DRESSING) : tone.map(v => v * 0.8));
  const frame = rnd() < 0.55 ? WHITE : pick(rnd, FRAME);
  const plain = rnd() < 0.5 ? lay(BRICK[1]) : { m: 'plaster', c: paint(tone.map(v => v * 0.82)) };
  const late = rnd() < 0.4; // from the 1920s: wide steel windows and a flatter top
  const arched = !late && rnd() < 0.5; // round heads to the top windows
  const H0 = Y + 4.5;
  const ups = q.fl - 1;
  const parapet = late ? 1.2 : 1.6;
  const fh = Math.min(4.3, Math.max(3.1, q.h && ups ? (q.h - 4.5 - parapet) / ups : 3.75));
  const top = H0 + ups * fh;
  const par = top + parapet;
  const lights = late ? 1 : rnd() < 0.5 ? 2 : 3;

  function opening(f, uc, a, b, ww, n) {
    reveal(wall.m, f, uc - ww / 2, a, uc + ww / 2, b, 0.26, wall.c);
    const each = ww / n;
    for (let j = 0; j < n; j++) {
      const u = uc + (j - (n - 1) / 2) * each;
      inst(late && ww > 1.6 ? 'steelwin' : 'win', f, u, a, -0.25, each - 0.04, b - a, 1, frame);
      inst('glass', f, u, a, -0.225, each - 0.1, b - a - 0.06, 1, [1, 1, 1], (rnd() * 16) | 0);
      if (j) box(f, u - each / 2, a, -0.24, 0.13, b - a, 0.14, trim);
    }
  }

  /** the storeys above the verandah on one street wall */
  function front(f, W) {
    const n = Math.max(1, Math.round(W / BAY));
    const bw = W / n;
    const pier = Math.min(0.62, bw * 0.2);
    const ww = bw - pier - 0.5;
    const wh = Math.min(2.45, fh - 1.35);
    for (let l = 0; l < ups; l++) {
      const v = H0 + l * fh;
      const last = l === ups - 1 && ups > 1;
      const a = v + (fh - wh) * 0.6;
      const b = a + wh;
      const holes = [];
      for (let i = 0; i < n; i++) holes.push([(i + 0.5) * bw - ww / 2, (i + 0.5) * bw + ww / 2]);
      under((u0, v0, u1, v1, c) => quad(wall.m, f, u0, v0, u1, v1, 0, c), 0, v, W, a, holes, wall.c);
      quad(wall.m, f, 0, b, W, v + fh, 0, wall.c);
      let u = 0;
      holes.forEach(([u0, u1]) => {
        const uc = (u0 + u1) / 2;
        quad(wall.m, f, u, a, u0, b, 0, wall.c);
        u = u1;
        opening(f, uc, a, b, ww, lights);
        mould(f, u0 - 0.08, u1 + 0.08, a - 0.13, 0, 'sill', trim);
        if (!late || l === 0) sunk(o, K, f, u0, u1, v + 0.16, a - 0.2, wall.m, wall.c, trim, ww + 1);
        if (last && arched) {
          const arch = archway(uc, b - 0.02, ww + 0.1, 0.42, 10);
          gable('trim', f, arch, 0, 0.04, trim);
          rim(f, arch, 0, 'arch', trim);
        }
      });
      quad(wall.m, f, u, a, W, b, 0, wall.c);
    }
    // piers from the verandah to the cornice, each with a foot and a head
    const head = top - 0.5;
    for (let i = 0; i <= n; i++) {
      const u = Math.min(W - pier / 2, Math.max(pier / 2, i * bw));
      if (ups > 0) {
        quad(wall.m, f, u - pier / 2, H0 + 0.5, u + pier / 2, head, OUT, wall.c);
        for (const s of [-1, 1]) side(f, u + (s * pier) / 2, s, H0 + 0.5, head);
        box(f, u, H0 + 0.1, 0, pier + 0.1, 0.42, OUT + 0.06, trim);
        box(f, u, head, 0, pier + 0.12, 0.3, OUT + 0.06, trim);
      }
    }
    mould(f, 0, W, H0 - 0.12, 0, 'string', trim, { k: 1.6 });
    if (ups > 3) mould(f, 0, W, top - fh - 0.05, 0.12, 'string', trim, { k: 1.1 });
    // cornice and parapet
    const k = late ? 1.1 : 1.7;
    quad(wall.m, f, 0, top, W, par, 0, wall.c);
    mould(f, 0, W, top - 0.16, 0, 'cornice', trim, { k });
    if (!late) for (let u = 0.4; u < W - 0.2; u += 0.62) inst('corbel', f, u, top - 0.34, 0.02, 1, 0.34, 0.42, trim);
    sunk(o, K, f, 0.2, W - 0.2, top + 0.47 * k + 0.02, par - 0.16, wall.m, wall.c, trim, bw);
    box(f, W / 2, par - 0.1, -0.06, W, 0.12, 0.16, trim);
    // a long front is broken up by a raised piece over its middle, or over each end
    if (n > 2)
      for (const i of n > 5 ? [0, n - 1] : [(n - 1) / 2]) {
        const u = (i + 0.5) * bw;
        box(f, u, par - 0.1, -0.26, bw, 0.62, 0.34, trim);
        mould(f, u - bw / 2 - 0.05, u + bw / 2 + 0.05, par + 0.46, 0.06, 'string', trim);
      }
  }
  /** the narrow side of a pier: s is which way it looks */
  function side(f, u, s, v0, v1) {
    const p = (y, n) => K.P(f, u, y, n);
    const q4 = s > 0 ? [p(v0, OUT), p(v0, 0), p(v1, 0), p(v1, OUT)] : [p(v0, 0), p(v0, OUT), p(v1, OUT), p(v1, 0)];
    o.quad(wall.m, ...q4, [f.ux * s, 0, f.uz * s], [0, v0, OUT, v0, OUT, v1, 0, v1], wall.c);
  }

  /** a wall on a lane or yard: plain, with smaller windows */
  function back(f, W) {
    const n = Math.max(1, Math.round(W / 4.4));
    const bw = W / n;
    const { m, c } = plain;
    quad(m, f, 0, 0, W, H0, 0, c);
    for (let l = 0; l < ups; l++) {
      const v = H0 + l * fh;
      const a = v + 1.05;
      const b = a + 1.6;
      quad(m, f, 0, v, W, a, 0, c);
      quad(m, f, 0, b, W, v + fh, 0, c);
      let u = 0;
      for (let i = 0; i < n; i++) {
        const uc = (i + 0.5) * bw;
        quad(m, f, u, a, uc - 0.55, b, 0, c);
        u = uc + 0.55;
        reveal(m, f, uc - 0.55, a, uc + 0.55, b, 0.2, c);
        inst('win', f, uc, a, -0.19, 1.1, 1.6, 1, frame);
        inst('glass', f, uc, a, -0.165, 1.02, 1.54, 1, [1, 1, 1], (rnd() * 16) | 0);
      }
      quad(m, f, u, a, W, b, 0, c);
    }
    quad(m, f, 0, top, W, par, 0, c);
  }
  return { H0, top, par, wall, trim, plain, front, back };
}
