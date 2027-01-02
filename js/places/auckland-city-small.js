// The low buildings of central Auckland that are not old: one to three storeys of shops, built or refronted since the 1950s. Each is one
// of four kinds: a framed picture window to each shop, a row of upright fins, a long steel window with a coloured panel under it, or
// dark metal cladding with tall slots. No renderer in here.
import { brick, paint } from '../matter.js';
import { H, pick } from './auckland-kit.js';

const RENDER = H(['#dcd8cf', '#c9c6be', '#a8a69f', '#6f7170', '#e6e3db', '#8c8a83', '#4b4e4f']);
const CLAD = H(['#b4b6b2', '#3a3d3f', '#2f3335', '#55585a', '#5d5348', '#454b49']);
const FINS = H(['#8a6a4b', '#3b3e40', '#a8a9a6', '#7a5f46', '#d3d0c8']);
const PANELS = H(['#8fa39c', '#5f7680', '#b9a77f', '#7c8a84', '#9b5f48', '#c7c3b8']); // enamel and mosaic of the 1950s and 1960s
const STEEL = H(['#25282a', '#2f3234', '#3b3a37']);
const TINT = [0.9, 0.96, 0.98];
const KINDS = ['picture', 'picture', 'fins', 'band', 'clad'];
const SHOP = 5.6;

export function smallBuilding(o, K, { q, rnd, Y }) {
  const { quad, inst, box, reveal } = K;
  const kind = pick(rnd, KINDS);
  const render = { m: 'plaster_fresh', c: paint(pick(rnd, RENDER)) };
  const bricks = brick({ r: rnd, tone: pick(rnd, H(['#8a5140', '#6a5a50', '#3f3d3c', '#a89c8a'])), scan: 'brick_r', age: 'fresh' });
  const wall = kind === 'clad' ? { m: 'metal', c: pick(rnd, CLAD) } : kind === 'picture' && rnd() < 0.4 ? bricks : render;
  const steel = pick(rnd, STEEL);
  const accent = pick(rnd, kind === 'band' ? PANELS : FINS);
  const trim = kind === 'clad' ? steel : render.c.map(v => v * 0.85);
  const plain = { m: 'plaster', c: render.c.map(v => v * 0.85) };
  const H0 = Y + 4.4;
  const ups = q.fl - 1;
  const parapet = ups ? 0.9 : 1.5 + rnd() * 0.9; // a single storey has a tall board of a front, as if it had more
  const fh = Math.min(4.2, Math.max(3.1, q.h && ups ? (q.h - 4.4 - parapet) / ups : 3.6));
  const top = H0 + ups * fh;
  const par = top + parapet;
  const cell = () => (rnd() < 0.3 ? 2 : pick(rnd, [8, 15, 8, 5]));

  /** a window with glass, a dark frame and bars every metre or so, set back in the wall */
  function pane(f, u0, v0, u1, v1, deep, each = 1.25) {
    reveal(wall.m, f, u0, v0, u1, v1, deep, wall.c);
    const n = Math.max(1, Math.round((u1 - u0) / each));
    const w = (u1 - u0) / n;
    for (let i = 0; i < n; i++) inst('glass', f, u0 + (i + 0.5) * w, v0, -deep + 0.01, w, v1 - v0, 1, TINT, cell());
    for (let i = 0; i <= n; i++) box(f, Math.min(u1 - 0.03, Math.max(u0 + 0.03, u0 + i * w)), v0, -deep, 0.06, v1 - v0, 0.07, steel);
    for (const v of [v0, v1 - 0.06]) box(f, (u0 + u1) / 2, v, -deep, u1 - u0, 0.06, 0.07, steel);
  }
  /** the wall of one storey with openings cut in it, each [u0, v0, u1, v1], from left to right */
  function pierced(f, W, v0, v1, holes) {
    let u = 0;
    for (const [a, b, c, d] of holes) {
      quad(wall.m, f, u, v0, a, v1, 0, wall.c);
      quad(wall.m, f, a, v0, c, b, 0, wall.c);
      quad(wall.m, f, a, d, c, v1, 0, wall.c);
      u = c;
    }
    quad(wall.m, f, u, v0, W, v1, 0, wall.c);
  }
  /** a frame that stands out round an opening */
  function surround(f, [a, b, c, d], t, out, col) {
    for (const u of [a - t / 2, c + t / 2]) box(f, u, b - t, 0, t, d - b + 2 * t, out, col);
    for (const v of [b - t, d]) box(f, (a + c) / 2, v, 0, c - a, t, out, col);
  }
  const fins = (f, W, v0, v1, step, out) => {
    const n = Math.max(2, Math.round((W - 0.3) / step));
    for (let i = 0; i <= n; i++) box(f, 0.15 + ((W - 0.3) * i) / n, v0, 0.02, 0.055, v1 - v0, out, accent);
  };
  const seams = (f, W, v0, v1, holes = []) => {
    const n = Math.max(1, Math.round(W / 0.48));
    for (let i = 0; i <= n; i++) {
      const u = Math.min(W - 0.015, Math.max(0.015, (W * i) / n));
      if (!holes.some(h => u > h[0] - 0.05 && u < h[2] + 0.05)) box(f, u, v0, 0, 0.022, v1 - v0, 0.035, wall.c);
    }
  };

  const storey = {
    picture(f, W, v) {
      const n = Math.max(1, Math.round(W / SHOP));
      const w = W / n;
      const holes = Array.from({ length: n }, (_, i) => [i * w + 0.75, v + 0.75, (i + 1) * w - 0.75, v + fh - 0.55]);
      if (w < 2.2) return quad(wall.m, f, 0, v, W, v + fh, 0, wall.c);
      pierced(f, W, v, v + fh, holes);
      for (const h of holes) {
        pane(f, ...h, 0.14);
        surround(f, h, 0.09, 0.26, steel);
      }
    },
    fins(f, W, v) {
      const hole = [0.3, v + 0.5, W - 0.3, v + fh - 0.35];
      if (W < 1.6) return quad(wall.m, f, 0, v, W, v + fh, 0, wall.c);
      pierced(f, W, v, v + fh, [hole]);
      pane(f, ...hole, 0.1, 1.4);
    },
    band(f, W, v) {
      const hole = [0.35, v + 1.15, W - 0.35, v + fh - 0.6];
      if (W < 1.6) return quad(wall.m, f, 0, v, W, v + fh, 0, wall.c);
      pierced(f, W, v, v + fh, [hole]);
      pane(f, ...hole, 0.12, 0.95);
      box(f, W / 2, hole[3] - 0.55, -0.11, W - 0.7, 0.05, 0.07, steel); // the top lights open
      quad('tile', f, hole[0], v + 0.3, hole[2], hole[1] - 0.02, 0.012, accent);
      surround(f, [hole[0], v + 0.3, hole[2], hole[3]], 0.13, 0.3, render.c);
    },
    clad(f, W, v) {
      const n = Math.max(1, Math.round(W / 2.1));
      const w = W / n;
      const holes = [];
      for (let i = 0; i < n; i++) {
        const a = (i + 0.2 + rnd() * 0.2) * w;
        if (rnd() < 0.72 && w > 1.5) holes.push([a, v + 0.45, a + 0.95, v + fh - 0.5]);
      }
      pierced(f, W, v, v + fh, holes);
      seams(f, W, v, v + fh, holes);
      for (const h of holes) {
        pane(f, ...h, 0.16);
        seamsOver(f, h, v);
      }
    },
  };
  const seamsOver = (f, h, v) => {
    for (const [a, b] of [
      [v, h[1]],
      [h[3], v + fh],
    ])
      box(f, (h[0] + h[2]) / 2, a, 0, 0.022, b - a, 0.035, wall.c);
  };

  function front(f, W) {
    for (let l = 0; l < ups; l++) storey[kind](f, W, H0 + l * fh);
    quad(wall.m, f, 0, top, W, par, 0, wall.c);
    if (kind === 'clad') seams(f, W, top, par);
    if (kind === 'fins' && W > 1.6) {
      const from = ups ? H0 + 0.2 : H0 - 0.1;
      fins(f, W, from, par - 0.25, 0.34, 0.2);
      for (const v of [from + 0.15, par - 0.45]) box(f, W / 2, v, 0, W - 0.3, 0.05, 0.1, steel);
    }
    if (kind === 'band' && !ups && W > 1.6) {
      quad('tile', f, 0.35, H0 + 0.1, W - 0.35, par - 0.35, 0.012, accent);
      surround(f, [0.35, H0 + 0.1, W - 0.35, par - 0.35], 0.13, 0.22, render.c);
    }
    if (kind === 'picture' && W > 3) {
      // joints in the render, or a course of brick on edge, mark each shop
      const n = Math.max(1, Math.round(W / SHOP));
      for (let i = 1; i < n; i++) box(f, (W * i) / n, H0, -0.01, 0.03, par - H0 - 0.1, 0.016, wall.c.map(v => v * 0.45));
      box(f, W / 2, H0, 0, W, 0.16, 0.05, trim);
    }
    box(f, W / 2, par - 0.07, -0.05, W, 0.09, 0.1, kind === 'picture' || kind === 'band' ? trim : steel);
  }

  /** a wall on a lane or yard */
  function back(f, W) {
    const { m, c } = plain;
    quad(m, f, 0, 0, W, H0, 0, c);
    for (let l = 0; l < ups; l++) {
      const v = H0 + l * fh;
      const n = Math.max(1, Math.round(W / 4));
      let u = 0;
      quad(m, f, 0, v, W, v + 1.1, 0, c);
      quad(m, f, 0, v + 2.5, W, v + fh, 0, c);
      for (let i = 0; i < n; i++) {
        const uc = ((i + 0.5) * W) / n;
        quad(m, f, u, v + 1.1, uc - 0.7, v + 2.5, 0, c);
        u = uc + 0.7;
        reveal(m, f, uc - 0.7, v + 1.1, u, v + 2.5, 0.12, c);
        for (const s of [-1, 1]) inst('glass', f, uc + s * 0.35, v + 1.1, -0.11, 0.7, 1.4, 1, TINT, cell());
        box(f, uc, v + 1.1, -0.12, 0.05, 1.4, 0.06, steel);
      }
      quad(m, f, u, v + 1.1, W, v + 2.5, 0, c);
    }
    quad(m, f, 0, top, W, par, 0, c);
  }
  return { H0, top, par, wall, trim, plain, front, back };
}
