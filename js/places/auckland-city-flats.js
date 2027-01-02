// Apartment towers of central Auckland, 1990s on: painted concrete slabs with a column of balconies to each flat, a strip of a
// second colour, and on some two floors of parking behind louvres over the shops, as along Hobson and Nelson Streets.
// No renderer in here.
import { paint } from '../matter.js';
import { H, pick } from './auckland-kit.js';

const PAINT = H(['#d9d6cd', '#c7c6c0', '#e2ddd0', '#b9b5aa', '#cfcac0', '#a8a8a3']);
const SECOND = H(['#5d6468', '#8b6f55', '#8c9489', '#6d7b82', '#a38f74', '#4a4d4f']);
const FRAME = H(['#3a3d3f', '#a9adaf', '#25282a']);
const FLAT = 6.4; // metres of street to a flat: a balcony and a bedroom
const LOUVRE = [0.2, 0.205, 0.21];

export function flats(o, K, { q, rnd, Y }) {
  const { quad, inst, box, reveal } = K;
  const wall = { m: 'plaster_fresh', c: paint(pick(rnd, PAINT)) };
  const second = paint(pick(rnd, SECOND));
  const frame = pick(rnd, FRAME);
  const plain = { m: 'plaster_fresh', c: wall.c.map(v => v * 0.94) };
  const parking = q.fl > 8 && rnd() < 0.45 ? 2 : 0;
  const railing = pick(rnd, ['glass', 'glass', 'bars', 'solid']);
  const H0 = Y + 4.4;
  const ups = q.fl - 1;
  const fh = Math.min(3.3, Math.max(2.75, q.h ? (q.h - 5.4) / ups : 2.9));
  const top = H0 + ups * fh;
  const par = top + 0.9;
  const deep = 1.25;

  function pane(f, u0, u1, a, b, n) {
    const uc = (u0 + u1) / 2;
    reveal(wall.m, f, u0, a, u1, b, 0.14, wall.c);
    for (let i = 0; i < n; i++) {
      const w = (u1 - u0) / n;
      inst('glass', f, u0 + (i + 0.5) * w, a, -0.13, w, b - a, 1, [0.85, 0.9, 0.9], (rnd() * 16) | 0);
      if (i) box(f, u0 + i * w, a, -0.13, 0.06, b - a, 0.06, frame);
    }
    for (const u of [u0 + 0.03, u1 - 0.03]) box(f, u, a, -0.13, 0.06, b - a, 0.06, frame);
    for (const y of [a, b - 0.06]) box(f, uc, y, -0.13, u1 - u0, 0.06, 0.06, frame);
  }
  function balcony(f, uc, w, v) {
    box(f, uc, v - 0.18, 0, w, 0.18, deep, wall.c);
    if (railing === 'solid') return box(f, uc, v, deep - 0.1, w, 1, 0.1, second);
    for (const s of [-1, 1]) box(f, uc + s * (w / 2 - 0.02), v + 0.98, 0, 0.04, 0.04, deep, frame);
    if (railing === 'glass') {
      inst('glassrail', f, uc, v, deep - 0.05, w, 1, 1, frame);
      return;
    }
    box(f, uc, v + 0.98, deep - 0.05, w, 0.05, 0.05, frame);
    for (let y = 0.12; y < 0.95; y += 0.17) box(f, uc, v + y, deep - 0.04, w, 0.025, 0.025, frame);
    for (let i = 0; i <= 2; i++) box(f, uc + (i / 2 - 0.5) * (w - 0.05), v, deep - 0.05, 0.05, 1, 0.05, frame);
  }

  function front(f, W) {
    const n = Math.max(1, Math.round(W / FLAT));
    const bw = W / n;
    for (let l = 0; l < ups; l++) {
      const v = H0 + l * fh;
      if (l < parking) {
        quad(wall.m, f, 0, v, W, v + 0.9, 0, wall.c);
        quad('metal', f, 0, v + 0.9, W, v + fh, -0.2, [0.02, 0.02, 0.022]);
        for (let y = 1; y < fh; y += 0.24) box(f, W / 2, v + y, -0.1, W, 0.05, 0.12, LOUVRE);
        continue;
      }
      for (let i = 0; i < n; i++) {
        const flip = i % 2; // flats lie back to back, so balconies stand in pairs
        const u = i * bw;
        const at = (a, b) => (flip ? [u + bw - b, u + bw - a] : [u + a, u + b]);
        const [d0, d1] = at(0.35, bw * 0.54); // glazed doors to the balcony
        const [w0, w1] = at(bw * 0.66, bw * 0.66 + 1.5);
        const b = v + 2.35;
        const c = wall.c;
        const [s0, s1] = at(bw * 0.58, bw); // the strip in the second colour
        const holes = [
          [d0, d1, v + 0.02],
          [w0, w1, v + 0.95],
        ].sort((p, r) => p[0] - r[0]);
        const colour = x => (x >= s0 - 0.01 && x <= s1 + 0.01 ? second : c);
        const cuts = [...new Set([u, u + bw, s0, s1, d0, d1, w0, w1])].sort((p, r) => p - r);
        for (let j = 1; j < cuts.length; j++) {
          const [p, r] = [cuts[j - 1], cuts[j]];
          const mid = (p + r) / 2;
          const hole = holes.find(h => mid > h[0] && mid < h[1]);
          if (!hole) quad(wall.m, f, p, v, r, v + fh, 0, colour(mid));
          else {
            quad(wall.m, f, p, v, r, hole[2], 0, colour(mid));
            quad(wall.m, f, p, b, r, v + fh, 0, colour(mid));
          }
        }
        pane(f, d0, d1, v + 0.02, b, 2);
        pane(f, w0, w1, v + 0.95, b, 2);
        balcony(f, (d0 + d1) / 2, d1 - d0 + 0.5, v);
      }
    }
    quad(wall.m, f, 0, top, W, par, 0, wall.c);
    box(f, W / 2, par - 0.06, -0.2, W, 0.08, 0.26, frame);
  }
  const back = (f, W) => {
    quad(plain.m, f, 0, 0, W, H0, 0, plain.c);
    front(f, W);
  };
  return { H0, top, par, wall, trim: wall.c.map(v => v * 0.85), plain, front, back, canopy: 'door', lobby: 1 };
}
