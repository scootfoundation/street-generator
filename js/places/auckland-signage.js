// Road signs on New Zealand streets and where they stand: street names, bus lane hours, parking limits, give way, and the banners
// on lighting columns. Sizes, colours and wording follow the Traffic Control Devices rule and Auckland Transport's sign guide; positions
// follow Dominion Road. The signs are flat shapes sharing one picture, drawn in auckland-signart.js. No renderer in here.
import { chance } from '../strewn.js';
import { lean, LEAN } from '../offtrue.js';
import { hash } from '../noise.js';
import { rod } from '../lightrail.js';
import { armOf } from '../model.js';
import { kerbLane } from './auckland-road.js';
import { busStops } from './auckland-marks.js';

/** the shared picture, in pixels. Street names fill the top, 16 to a street */
export const SHEET = { w: 2048, h: 1088 };
export const NAMES = { w: 512, h: 104, row: 4, most: 16 };
export const CELLS = {
  busAM: [0, 416, 256, 256],
  busPM: [0, 672, 256, 256],
  turning: [256, 416, 256, 256],
  giveway: [256, 672, 256, 226],
  parking: [768, 416, 160, 480],
  banner0: [944, 416, 192, 512],
  banner1: [1136, 416, 192, 512],
  banner2: [1328, 416, 192, 512],
  banner3: [1520, 416, 192, 512],
  back: [1760, 432, 64, 64],
  carpark: [0, 944, 448, 128],
  busstop: [1760, 512, 192, 282],
  times: [1760, 810, 160, 256],
};
const nameCell = i => [(i % NAMES.row) * NAMES.w, Math.floor(i / NAMES.row) * NAMES.h, NAMES.w, NAMES.h];

/** a motorway has no street names, so its direction signs take their place in the picture, each the size of two */
export const GUIDE = { w: 512, h: 208, row: 4, most: 8 };
/** the cell for a direction sign { to: [places], arrow }, as nameOf. Null once the picture is full */
export function guideCell(o, sign) {
  const all = (o.roadNames ||= []),
    key = 'guide:' + JSON.stringify(sign);
  let i = all.indexOf(key);
  if (i < 0) {
    if (all.length >= GUIDE.most) return null;
    i = all.push(key) - 1;
  }
  return [(i % GUIDE.row) * GUIDE.w, Math.floor(i / GUIDE.row) * GUIDE.h, GUIDE.w, GUIDE.h];
}

const SHORT = {
  Road: 'Rd', Street: 'St', Avenue: 'Ave', Terrace: 'Tce', Place: 'Pl', Crescent: 'Cr', Drive: 'Dr', Lane: 'Ln', Parade: 'Pde',
  Boulevard: 'Bvd', Court: 'Ct', Grove: 'Gr', Highway: 'Hwy', Square: 'Sq', Close: 'Cl', Esplanade: 'Esp', Quay: 'Quay',
};
/** a street's name as its sign has it: the abbreviations are Auckland Transport's */
export const shortName = n => n.replace(/\s+(\w+)$/, (all, w) => (SHORT[w] ? ' ' + SHORT[w] : all));

/** the cell for a street name, which is added to the street's list the first time. -1 once the picture is full */
function nameOf(o, name) {
  const all = (o.roadNames ||= []);
  const n = shortName(name);
  let i = all.indexOf(n);
  if (i < 0 && all.length < NAMES.most) i = all.push(n) - 1;
  return i;
}

const RECT = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
const SHAPE = {
  rect: RECT,
  down: [[0, -0.5], [0.06, -0.47], [0.5, 0.42], [0.46, 0.5], [-0.46, 0.5], [-0.5, 0.42], [-0.06, -0.47]],
};
/** one sign. at = its middle, r = to the reader's right, n = out of its face, w and h in metres; both = the same on the back, otherwise bare metal */
export function plate(o, cell, at, r, n, w, h, { both = false, shape = 'rect' } = {}) {
  const m = o.m('roadsign');
  const pts = SHAPE[shape];
  const uv = ([x, y, cw, ch], [a, b]) => [(x + 1 + (a + 0.5) * (cw - 2)) / SHEET.w, 1 - (y + 1 + (0.5 - b) * (ch - 2)) / SHEET.h];
  for (const s of [1, -1]) {
    const e = m.p.length / 3;
    const list = s > 0 ? pts : pts.slice().reverse();
    for (const [a, b] of list) {
      const out = s * 0.003;
      m.p.push(at[0] + r[0] * a * w + n[0] * out, at[1] + b * h, at[2] + r[1] * a * w + n[1] * out);
      m.n.push(n[0] * s, 0, n[1] * s);
      m.c.push(1, 1, 1);
      m.uv.push(...(s > 0 ? uv(cell, [a, b]) : both ? uv(cell, [-a, b]) : uv(CELLS.back, [-a, b])));
    }
    for (let k = 1; k < list.length - 1; k++) m.i.push(e, e + k, e + k + 1);
  }
}
/** the reader's right, for a sign that faces n */
const right = n => [n[1], -n[0]];
const minus = v => [-v[0], -v[1]];
const unit = v => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l];
};

/** along the street, and from one side towards the road, at s */
function axes(R, s, side) {
  const f = R.path.at(s);
  const a = R.path.pos(s, side);
  const b = R.path.pos(s, 0);
  return { T: [f.tx, f.tz], Z: unit([b[0] - a[0], b[1] - a[1]]) };
}

const flat = (p, y) => [0, 2].map(i => on(p, y)[i]);
/** a street name on a pole, running from it along u */
function blade(o, name, p, y, u) {
  const i = nameOf(o, name);
  if (i < 0) return;
  const w = 1.1;
  const at = [p[0] + u[0] * (w / 2 + 0.05), y, p[1] + u[1] * (w / 2 + 0.05)];
  plate(o, nameCell(i), at, u, [-u[1], u[0]], w, 0.224, { both: true });
}
const GREY = [0.4, 0.42, 0.43];

/** the signs on one signal pole: both street names, and a reminder to drivers turning. d = 1 where the pole stands past the junction */
export function signalSigns(o, R, c, s, x, side, d, arm) {
  if (arm) return;
  const p = R.path.pos(s, x);
  const { T, Z } = axes(R, s, side);
  const arm_ = side < 0 ? c.L : c.R;
  blade(o, R.st.name, p, 5.05 + 0.15, [T[0] * d, T[1] * d]);
  blade(o, arm_?.name || c.name || 'Side street', p, 4.79 + 0.15, minus(Z));
  const X = side < 0 ? minus(T) : T; // towards the traffic on this side
  const q = [p[0] + X[0] * 0.1, 4.2 + 0.15, p[1] + X[1] * 0.1];
  plate(o, CELLS.turning, q, right(X), X, 0.6, 0.6);
}

const GROUND = /^(lamp|signal|signpost|powerpole|post|bin|bench|wheelie|rack|bike|board|cabinet|planter|cafe|pot|goods|tram|nikau|titoki|pohutukawa|plane|kiosk|stall|shelter|dock)/;
/** is anything that stands on the footway within r of x, z? */
export function taken(o, x, z, r) {
  for (const k in o.inst) {
    if (!GROUND.test(k)) continue;
    const m = o.inst[k].m;
    for (let i = 0; i < m.length; i += 16) if (Math.hypot(m[i + 12] - x, m[i + 14] - z) < r) return true;
  }
  return false;
}

/** the edge of the footway next to the road at s, and the strip beside it */
export function kerbAt(R, s, side) {
  const A = R.layout(s);
  const l = side < 0 ? A : A.slice().reverse();
  const i = l.findIndex(q => !q.h);
  return i > 0 ? { x: side < 0 ? l[i].x0 : l[i].x1, w: l.slice(0, i).reduce((a, q) => a + q.w, 0), next: l[i] } : null;
}

/** the middle of a post whose foot is at p, y up, with its lean, and k in front of it along n */
function on(p, y, n = [0, 0], k = 0.036) {
  const l = lean(p[0], p[1], LEAN.signpost);
  return [p[0] + l[0] * (y - 0.15) + n[0] * k, y, p[1] + l[1] * (y - 0.15) + n[1] * k];
}

/** put up a post at s, or a little way along if something is there, and hand its foot to signs */
function post(o, R, s, side, signs, where) {
  const p = stand(o, R, 'signpost', s, side, where);
  if (p) signs(p.foot, axes(R, p.s, side));
  return !!p;
}
/** stands model k on the footway back metres from the kerb, facing the road, with nothing else within room of it. Says where, or null */
export function stand(o, R, k, s, side, { back = 0.42, tries = [0, 1.4, -1.4, 2.8, -2.8], clear = 5.8, room = 1 } = {}) {
  for (const more of tries) {
    if (R.cross.some(c => Math.abs(s + more - c.s) < c.hw + clear)) continue; // people wait to cross there
    const e = kerbAt(R, s + more, side);
    if (!e || e.w < Math.max(1.6, back + 0.8)) continue;
    const p = R.path.pos(s + more, e.x + side * back);
    if (taken(o, p[0], p[1], room)) continue;
    const { T, Z } = axes(R, s + more, side);
    const face = k === 'signpost' ? T : Z;
    o.at(k, p[0], 0.15, p[1], face[0], face[1]);
    return { foot: p, s: s + more };
  }
  return null;
}

/** bus lane hours at each green block, and parking limits between them */
function kerbSigns(o, R) {
  const big = [...R.cross].sort((a, b) => a.s - b.s);
  const ends = [-R.ext[0], ...big.flatMap(c => [c.s - c.hw, c.s + c.hw]), R.L + R.ext[1]];
  for (let i = 0; i < ends.length; i += 2)
    for (const side of [-1, 1]) {
      const [a, b] = [ends[i], ends[i + 1]];
      if (b - a < 24) continue;
      const mid = (a + b) / 2;
      const q = kerbAt(R, mid, side)?.next;
      if (q?.t !== 'peak') continue;
      const K = kerbLane(R, mid, mid, q.d);
      const X = T => [-T[0] * q.d, -T[1] * q.d]; // towards the traffic in the lane
      const go = (s, f) => s > a + 4 && s < b - 4 && post(o, R, s, side, f);
      for (const [g0, g1] of K.green)
        go((q.d > 0 ? g0 : g1) + q.d, (p, { T }) => {
          const n = X(T);
          plate(o, CELLS[side < 0 ? 'busAM' : 'busPM'], on(p, 2.9, n), right(n), n, 0.45, 0.45);
        });
      const G = [...K.green].sort((u, v) => u[0] - v[0]);
      for (let k = 0; k + 1 < G.length; k++) {
        const s = (G[k][1] + G[k + 1][0]) / 2;
        if (!K.free(s)) continue;
        go(s, (p, { T, Z }) => {
          const n = unit([Z[0] + X(T)[0] * 0.55, Z[1] + X(T)[1] * 0.55]);
          plate(o, CELLS.parking, on(p, 2.8, n), right(n), n, 0.225, 0.675);
        });
      }
    }
}

/** a bus stop: the sign at the head of its box, and the times below it at reading height */
function stopSigns(o, R) {
  for (const side of [-1, 1])
    for (const [a, b] of busStops(R, side)) {
      const s = side < 0 ? b - 0.4 : a + 0.4; // traffic on the left of the road goes up the street on one side and down on the other
      const signs = (p, { T }) => {
        const n = side < 0 ? minus(T) : T;
        plate(o, CELLS.busstop, on(p, 2.72, n), right(n), n, 0.3, 0.44);
        plate(o, CELLS.times, on(p, 1.55, n), right(n), n, 0.24, 0.385, { both: true });
      };
      post(o, R, s, side, signs, { back: 1.05, tries: [0, 0.7, -0.7, 1.4, -1.4, -2.2] });
    }
}

/** the sign alone, for a stop the map has. way: 1 where its buses go up the street */
export function stopSign(o, R, s, side, way) {
  const sign = (p, { T }) => {
    const n = way > 0 ? minus(T) : T;
    plate(o, CELLS.busstop, on(p, 2.72, n), right(n), n, 0.3, 0.44);
  };
  return post(o, R, s, side, sign, { back: 0.6, tries: [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2], clear: 2 });
}

/** side streets without signals: a give way sign facing those coming out, and the street's name on the other corner */
function minorStreets(o, R) {
  for (const c of R.cross) {
    if (!c.minor || c.ghost) continue;
    for (const side of [-1, 1]) {
      const A = armOf(c, side);
      const e = kerbAt(R, c.s + c.hw + 1, side) || kerbAt(R, c.s - c.hw - 1, side);
      if (!A || !e) continue;
      const left = R.st.drive === 'left' ? -side : side;
      const at = (d, x) => R.path.pos(c.s + A.o + d * (A.hw + 0.5) + A.k * Math.max(0, Math.abs(x) - R.bl), x);
      const g = at(left, e.x + side * Math.min(2.6, e.w - 0.3));
      const { T, Z } = axes(R, c.s, side);
      if (!taken(o, g[0], g[1], 0.7)) {
        const n = unit([-Z[0] + T[0] * A.k, -Z[1] + T[1] * A.k]);
        o.at('signpost', g[0], 0.15, g[1], T[0], T[1]);
        plate(o, CELLS.giveway, on(g, 2.78, n), right(n), n, 0.75, 0.66, { shape: 'down' });
      }
      const s = c.s - left * (c.hw + 1.35);
      const names = (p, { T, Z }) => {
        blade(o, R.st.name, flat(p, 3.09), 3.09, [-T[0] * left, -T[1] * left]);
        blade(o, (side < 0 ? c.L : c.R)?.name || c.name || 'Side street', flat(p, 2.84), 2.84, minus(Z));
      };
      post(o, R, s, side, names, { back: 0.5, tries: [0], clear: 0.3 });
    }
  }
}

/** a bar for banners on each lighting column, with banners up on some, and one sign to the car park. People who run the shops put these up */
function columns(o, R) {
  const M = o.inst.lampnz?.m || [];
  let park = false;
  for (let i = 0; i < M.length; i += 16) {
    const [x, z] = [M[i + 12], M[i + 14]];
    const q = R.path.nearest(x, z);
    const side = Math.sign(q.x);
    const { T, Z } = axes(R, q.s, side);
    const [lx, lz] = lean(x, z, LEAN.lampnz);
    const at = (u, y, v = [0, 0], k = 0) => [x + lx * y + Z[0] * u + v[0] * k, y + 0.15, z + lz * y + Z[1] * u + v[1] * k];
    rod(o, at(-0.72, 6.35), at(0.72, 6.35), 0.014, GREY);
    if (chance(x, z, 131) < 0.55) {
      const k = Math.floor(hash(x, z) * 4);
      for (const s of [-1, 1]) {
        plate(o, CELLS['banner' + ((k + (s > 0 ? 1 : 0)) % 4)], at(s * 0.4, 5.6), minus(Z), [Z[1], -Z[0]], 0.54, 1.44, { both: true });
        rod(o, at(s * 0.1, 4.87), at(s * 0.68, 4.87), 0.009, GREY);
      }
    }
    if (!park && side > 0 && q.s > 20 && R.cross.some(c => !c.minor && !c.ghost && c.s - q.s > 0 && c.s - q.s < 32)) {
      park = true;
      plate(o, CELLS.carpark, at(0, 3.55, T, -0.62), [-T[0], -T[1]], Z, 0.98, 0.28, { both: false });
    }
  }
}

/** everything above, once the street and what stands on it are there */
export function streetSigns(o, R) {
  stopSigns(o, R);
  kerbSigns(o, R);
  minorStreets(o, R);
  if (R.st.lots === 'valley') columns(o, R);
}

/** power poles and their wires along one side of a side street. Dominion Road itself has its cables underground. P(s, x, y) is a point
 *  s metres along the main street from the middle of the side street and x metres off it */
export function sidePoles(o, P, C, side, bl, far, wires) {
  const e = -side * (C.hw + 0.5);
  let last = null;
  for (let u = 23; u < far; u += 35.5) {
    const p = P(e, side * (bl + u), 0.15);
    const a = P(0, side * (bl + u), 0);
    const road = unit([a[0] - p[0], a[2] - p[2]]);
    o.at('powerpole', p[0], 0.15, p[2], -road[1], road[0]); // its own x axis points at the road
    const l = lean(p[0], p[2], LEAN.powerpole);
    const ends = wires.map(([x, y]) => [p[0] + road[0] * x + l[0] * y, y + 0.15, p[2] + road[1] * x + l[1] * y]);
    if (last)
      ends.forEach((b, i) => {
        const a = last[i];
        const sag = 0.55 * (0.7 + 0.75 * hash(u + i * 3, side));
        const on = f => [0, 1, 2].map(j => a[j] + (b[j] - a[j]) * f - (j === 1 ? 4 * sag * f * (1 - f) : 0));
        for (let k = 0; k < 6; k++) rod(o, on(k / 6), on((k + 1) / 6), 0.014, [0.03, 0.03, 0.03]);
      });
    last = ends;
  }
}
/** across a power pole and up: where its wires sit */
export const WIRES = [[-0.95, 8.86], [-0.4, 8.86], [0.4, 8.86], [0.95, 8.86]];

/** the colour of one signal pole: yellow here, faded differently on each; plain grey abroad */
export function poleColour(x, z, nz) {
  const v = hash(x * 1.7, z * 2.3);
  return nz ? [0.68 + 0.08 * v, 0.34 + 0.07 * v, 0.035 + 0.035 * v] : [0.3, 0.32, 0.33];
}
