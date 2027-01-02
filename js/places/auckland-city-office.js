// Office towers of central Auckland. `office` is the concrete kind of the 1960s to 1980s: bands, a deep grid, or close ribs.
// `glass` is the kind since: a curtain wall with slim frames, sun blades or fins, and a screen round the plant on top.
// No renderer in here.
import { paint } from '../matter.js';
import { H, pick } from './auckland-kit.js';

const CONCRETE = H(['#c9c2b3', '#b5b1a8', '#d8d4ca', '#a39a8b', '#bdb6a6', '#8f887c']);
const DARK_FRAME = [0.03, 0.033, 0.036];
const ALLOY = [0.34, 0.35, 0.36];
const TINT = [
  [0.84, 0.97, 1],
  [0.9, 0.97, 1],
  [0.8, 0.9, 0.9],
  [0.93, 0.95, 0.93],
];
/** the solid strip between floors of a curtain wall: glass painted behind */
const SPANDREL = H(['#63757d', '#7f8d92', '#76857f', '#48545a', '#98a2a4']);
const FRAMES = H(['#a9adaf', '#4a4f52', '#dcdcd8', '#c3c5c4', '#6a5f54']);
const FIN = H(['#d9d8d2', '#8a7358', '#4b4f52', '#b4b7b8']);
const PANE = 1.5; // metres, the grid offices are planned on

/** which picture shows behind a pane of a floor: the dark of a deep office, with blinds down in runs of a few panes. See rooms in textures.js */
const DEEP_ROOM = [8, 15];
const BLINDS = 2;
const rooms = rnd => {
  let left = 0;
  let cell;
  return () => {
    if (left-- <= 0) {
      left = 1 + ((rnd() * 5) | 0);
      cell = rnd() < 0.27 ? BLINDS : pick(rnd, DEEP_ROOM);
    }
    return cell;
  };
};
/** height of a storey: what the map says, if that is likely */
const storey = (q, ground, roof, usual) => Math.min(4.4, Math.max(3.1, q.h ? (q.h - ground - roof) / Math.max(1, q.fl - 1) : usual));

export function office(o, K, { q, rnd, Y }) {
  const { quad, inst, box } = K;
  const wall = { m: 'precast', c: paint(pick(rnd, CONCRETE)) };
  const trim = wall.c.map(v => v * 0.92);
  const plain = { m: 'precast', c: wall.c.map(v => v * 0.9) };
  const look = pick(rnd, ['bands', 'bands', 'grid', 'ribs']);
  const H0 = Y + 4.8;
  const ups = q.fl - 1;
  const fh = storey(q, 4.8, 1.2, 3.55);
  const top = H0 + ups * fh;
  const par = top + 1.2;
  const room = rooms(rnd);
  const sill = { bands: 1.25, grid: 0.85, ribs: 1 }[look];
  const high = { bands: 1.75, grid: 2.1, ribs: 1.9 }[look];
  const out = { bands: 0.32, grid: 0.5, ribs: 0.38 }[look]; // how far the concrete stands in front of the glass
  const step = { bands: PANE, grid: 3.2, ribs: PANE }[look];

  function front(f, W) {
    const n = Math.max(1, Math.round(W / step));
    const bw = W / n;
    for (let l = 0; l < ups; l++) {
      const v = H0 + l * fh;
      // the wall lies back behind the glass line; bands and frames are laid over it
      box(f, W / 2, v - (fh - sill - high) + 0.001, -0.3, W, fh - high, look === 'bands' ? 0.3 + out : 0.34, wall.c);
      for (let i = 0; i < n; i++) {
        const each = look === 'grid' ? 2 : 1;
        for (let j = 0; j < each; j++)
          inst('glass', f, (i + (j + 0.5) / each) * bw, v + sill, -0.12, bw / each, high, 1, TINT[2], room());
        if (look !== 'grid') box(f, i * bw, v + sill, -0.14, 0.07, high, 0.1, DARK_FRAME);
        else box(f, (i + 0.5) * bw, v + sill, -0.14, 0.07, high, 0.1, DARK_FRAME);
      }
    }
    if (look !== 'bands')
      for (let i = 0; i <= n; i++) {
        const w = look === 'grid' ? 0.5 : 0.3;
        box(f, Math.min(W - w / 2, Math.max(w / 2, i * bw)), H0 - 0.3, -0.15, w, top - H0 + 0.5, out + 0.15, trim);
      }
    quad('precast', f, 0, H0 - 0.4, W, H0, 0.02, trim);
    box(f, W / 2, top + sill - fh + high, -0.3, W, par - (top + sill - fh + high), 0.3 + out, wall.c);
  }
  const back = (f, W) => {
    quad('precast', f, 0, 0, W, H0, 0, plain.c);
    front(f, W);
  };
  return { H0, top, par, wall, trim, plain, front, back, canopy: rnd() < 0.75 ? 'all' : 'door', lobby: 1, tall: true };
}

export function glass(o, K, { q, rnd, Y }) {
  const { quad, inst, box } = K;
  const frame = pick(rnd, FRAMES);
  const spandrel = pick(rnd, SPANDREL);
  const tint = pick(rnd, TINT);
  const fin = pick(rnd, FIN);
  const look = pick(rnd, ['plain', 'blades', 'fins', 'plain']);
  const wall = { m: 'metal', c: spandrel };
  const H0 = Y + 5.4;
  const ups = q.fl - 1;
  const screen = q.fl > 8 ? 3.2 : 1.2;
  const fh = storey(q, 5.4, screen, 3.75);
  const top = H0 + ups * fh;
  const par = top + screen;
  const band = 0.85;
  const room = rooms(rnd);

  function front(f, W) {
    const n = Math.max(1, Math.round(W / PANE));
    const bw = W / n;
    for (let l = 0; l < ups; l++) {
      const v = H0 + l * fh;
      quad('metal', f, 0, v, W, v + band, 0, spandrel);
      for (let i = 0; i < n; i++) inst('glass', f, (i + 0.5) * bw, v + band, -0.01, bw, fh - band, 1, tint, room());
      box(f, W / 2, v + band - 0.03, 0, W, 0.06, 0.05, frame);
      if (look === 'blades') box(f, W / 2, v + fh - 0.5, 0, W, 0.07, 0.55, fin);
    }
    for (let i = 0; i <= n; i++) {
      const u = Math.min(W - 0.03, Math.max(0.03, i * bw));
      const big = look === 'fins';
      box(f, u, H0, 0, big ? 0.09 : 0.05, top - H0, big ? 0.42 : 0.07, big ? fin : frame);
    }
    // louvres hide the plant on the roof of a tall one
    quad('metal', f, 0, top, W, par, 0, frame.map(v => v * 0.55));
    for (let y = top + 0.15; y < par - 0.1; y += 0.3) box(f, W / 2, y, 0, W, 0.06, 0.1, frame);
    box(f, W / 2, H0 - 0.25, 0, W, 0.25, 0.12, frame);
  }
  const back = (f, W) => {
    quad('metal', f, 0, 0, W, H0, 0, spandrel);
    front(f, W);
  };
  const plain = { m: 'metal', c: spandrel };
  return { H0, top, par, wall, trim: ALLOY, plain, front, back, canopy: rnd() < 0.5 ? 'all' : 'door', lobby: 1, tall: true };
}
