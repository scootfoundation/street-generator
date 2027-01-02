// The ground between everything: one picture of lawns, yards, drives, streets, footpaths, car parks and the shade under
// trees, drawn from the record (record.js) and laid over the land. Two of them: a sharp one close in, a coarse one beyond.
import * as T from 'three';
import { look } from './regions.js';
import { spaces } from './around.js';
import { corners } from '../carpark/plan.js';
import { REACH } from './record.js';
import { dense, gap } from '../street/overbridges.js';

export const NEAR = 400; // half the side of the sharp one, a whole number of 40 m ground squares
const SIZE = 2048;
const hash = (x, z) => {
  const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** road r without what lies on the decks of a bridge: what is under one is land */
function ashore(r, decks) {
  const on = (x, z) => decks?.some(d => gap(d, x, z) < 1);
  if (!decks?.length || !r.p.some((p, i) => on(...p) || (i && on((p[0] + r.p[i - 1][0]) / 2, (p[1] + r.p[i - 1][1]) / 2)))) return [r];
  const out = [[]];
  for (const p of dense(r.p)) on(...p) ? out.at(-1).length && out.push([]) : out.at(-1).push(p);
  return out.filter(p => p.length > 1).map(p => ({ ...r, p }));
}
function paint(rec, half) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = SIZE;
  const g = cv.getContext('2d'),
    L = look(rec.reg),
    k = SIZE / (2 * half),
    near = (x, z, r) => Math.abs(x) - r < half && Math.abs(z) - r < half,
    ring = P => {
      g.beginPath();
      P.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      g.closePath();
    },
    spot = (x, z, r, col) => {
      g.fillStyle = col;
      g.beginPath();
      g.arc(x, z, r, 0, 6.3);
      g.fill();
    };
  g.setTransform(k, 0, 0, k, half * k, half * k);
  const grass = rec.base || L.grass;
  g.fillStyle = grass;
  g.fillRect(-half, -half, 2 * half, 2 * half);
  // lawns are never one green: dry, clover, moss and bare patches
  const P = ['#8a8a5a', '#55683a', '#7b8450', '#4c5c36', '#93866a'];
  g.globalAlpha = rec.base ? 0.05 : 0.16;
  for (let i = 0; i < 9000; i++) spot((hash(i, 1) * 2 - 1) * half, (hash(i, 2) * 2 - 1) * half, (1.5 + hash(i, 3) ** 2 * 16) * (half > 500 ? 2.5 : 1), P[i % 5]);
  g.globalAlpha = 1;
  for (const l of rec.land) {
    if (l.k === 'parking') continue;
    ring(l.p);
    g.fillStyle = { park: '#6f8145', wood: '#3c4630', water: '#47616a', paved: '#85847f' }[l.k];
    g.globalAlpha = l.k === 'paved' ? 0.85 : l.k === 'park' ? 0.7 : 1;
    g.fill();
    g.globalAlpha = 1;
  }
  // paving round each house, and a drive to its street
  const cars = rec.roads.filter(r => r.k === 'car').flatMap(r => ashore(r, rec.decks)),
    BOX = 60,
    grid = new Map();
  for (const r of cars)
    for (let i = 1; i < r.p.length; i++) {
      const [a, b] = [r.p[i - 1], r.p[i]],
        n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8) || 1;
      for (let j = 0; j <= n; j++) {
        const x = a[0] + ((b[0] - a[0]) * j) / n,
          z = a[1] + ((b[1] - a[1]) * j) / n,
          q = Math.floor(x / BOX) + ',' + Math.floor(z / BOX);
        (grid.get(q) || grid.set(q, []).get(q)).push([x, z]);
      }
    }
  const street = (x, z) => {
    let m = 46,
      to = null;
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++)
        for (const p of grid.get(Math.floor(x / BOX) + i + ',' + (Math.floor(z / BOX) + j)) || []) {
          const d = Math.hypot(p[0] - x, p[1] - z);
          if (d < m) ((m = d), (to = p));
        }
    return to;
  };
  const DRIVE = ['#a5a39b', '#8f8d86', '#77767a', '#b0aa9c', '#9c8f80'];
  for (const b of rec.bld) {
    if (!near(b.x, b.z, 40)) continue;
    const u = hash(b.x, b.z);
    if (b.big) {
      for (const [a, e, w, d] of b.parts) {
        g.save();
        g.transform(b.c, b.s, -b.s, b.c, b.x, b.z);
        g.fillStyle = '#7f7e7a';
        g.fillRect(a - w / 2 - 5, e - d / 2 - 5, w + 10, d + 10);
        g.restore();
      }
      continue;
    }
    const to = street(b.x, b.z);
    if (to && u < 0.85) {
      g.strokeStyle = DRIVE[(u * 97) % 5 | 0];
      g.lineWidth = 2.6 + u;
      const o = (b.parts[0][3] / 2 + 1.5) * (u < 0.4 ? 1 : -1);
      g.beginPath();
      g.moveTo(b.x - b.s * o, b.z + b.c * o);
      g.lineTo(to[0] - b.s * o * 0.6, to[1] + b.c * o * 0.6);
      g.stroke();
    }
    if (hash(b.z, b.x) < L.yard + 0.2) {
      g.save();
      g.transform(b.c, b.s, -b.s, b.c, b.x, b.z);
      g.fillStyle = DRIVE[(u * 53) % 5 | 0];
      const [a, e, w, d] = b.parts[0],
        s = 2.5 + u * 5;
      g.globalAlpha = 0.9;
      g.fillRect(a - w / 2 - (u < 0.5 ? s : 0.8), e - d / 2 - (u < 0.5 ? 0.8 : s), w + (u < 0.5 ? s : 1.6), d + (u < 0.5 ? 1.6 : s));
      g.restore();
      g.globalAlpha = 1;
    }
  }
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const roads = (list, wide, col, dash) => {
    g.strokeStyle = col;
    g.setLineDash(dash || []);
    for (const r of list) {
      g.lineWidth = wide(r);
      g.beginPath();
      r.p.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      g.stroke();
    }
    g.setLineDash([]);
  };
  roads(cars, r => r.w + 6.6, '#a9a7a0');
  roads(cars, r => r.w + 3.4, grass);
  roads(cars, r => r.w + 0.7, '#b3b1aa');
  roads(rec.roads.filter(r => r.k === 'svc'), r => r.w + 0.5, '#8b8a85');
  roads(rec.roads.filter(r => r.k === 'path' || r.k === 'ped'), r => r.w, '#aba79c');
  g.lineCap = 'butt';
  for (const l of rec.land) {
    if (l.k !== 'parking') continue;
    ring(l.p);
    g.fillStyle = '#66666a';
    g.fill();
    if (half > 500) continue;
    g.strokeStyle = '#d2d1ca';
    g.lineWidth = 0.18;
    g.beginPath();
    for (const q of spaces(l))
      for (const e of [-1.27, 1.27]) {
        g.moveTo(q.x - q.s * e - q.c * 2.4, q.z + q.c * e - q.s * 2.4);
        g.lineTo(q.x - q.s * e + q.c * 2.4, q.z + q.c * e + q.s * 2.4);
      }
    g.stroke();
    g.fillStyle = '#59613f';
    for (const q of l.plan?.isles || []) {
      ring(corners(q));
      g.fill();
    }
  }
  g.lineCap = 'round';
  roads(cars, r => r.w, '#64656a');
  g.globalAlpha = 0.25;
  roads(cars, r => r.w * 0.28, '#4f5055'); // worn and oily down the middle
  g.globalAlpha = 1;
  g.lineCap = 'butt';
  roads(cars.filter(r => r.w > 6.8), () => 0.16, '#d9d8d2', [3, 7]);
  // shade and leaf litter
  g.globalAlpha = 0.34;
  for (const t of rec.trees) if (near(t.x, t.z, t.r)) spot(t.x, t.z, t.r * 1.05, '#1f2618');
  for (const b of rec.bld) {
    if (!near(b.x, b.z, 40)) continue;
    g.save();
    g.transform(b.c, b.s, -b.s, b.c, b.x, b.z);
    g.fillStyle = '#23241f';
    for (const [a, e, w, d] of b.parts) g.fillRect(a - w / 2 - 0.9, e - d / 2 - 0.9, w + 1.8, d + 1.8);
    g.restore();
  }
  g.globalAlpha = 1;
  const t = new T.CanvasTexture(cv);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  t.flipY = false;
  return t;
}

/** [sharp, coarse] pictures of the ground */
export const groundPictures = rec => [paint(rec, NEAR), paint(rec, REACH)];

/**
 * the land as two parts, each with its place on its own picture. q: { p, c, ix } from ground.js sheet().
 * Returns [near, far] as geometries that share their points
 */
export function spread(q) {
  const P = q.p,
    near = [],
    far = [];
  for (let i = 0; i < q.ix.length; i += 3) {
    const t = [q.ix[i], q.ix[i + 1], q.ix[i + 2]],
      x = (P[t[0] * 3] + P[t[1] * 3] + P[t[2] * 3]) / 3,
      z = (P[t[0] * 3 + 2] + P[t[1] * 3 + 2] + P[t[2] * 3 + 2]) / 3;
    (t.every(j => Math.abs(P[j * 3]) <= NEAR && Math.abs(P[j * 3 + 2]) <= NEAR) ? near : far).push(...t);
  }
  const nor = plainLand(q); // worked out over the whole, so no seam shows where the parts meet
  nor.computeVertexNormals();
  const pos = new T.Float32BufferAttribute(P, 3),
    col = new T.Float32BufferAttribute(q.c, 3);
  return [
    [near, NEAR],
    [far, REACH],
  ].map(([ix, half]) => {
    const g = new T.BufferGeometry(),
      uv = new Float32Array((P.length / 3) * 2);
    for (let i = 0; i < P.length / 3; i++) {
      uv[i * 2] = Math.min(0.9995, Math.max(0.0005, P[i * 3] / (2 * half) + 0.5));
      uv[i * 2 + 1] = Math.min(0.9995, Math.max(0.0005, P[i * 3 + 2] / (2 * half) + 0.5));
    }
    g.setAttribute('position', pos);
    g.setAttribute('normal', nor.attributes.normal);
    g.setAttribute('color', col);
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    g.setIndex(ix);
    return g;
  });
}

/** flat land where a street has no hills, in the same form as sheet() in ground.js */
export function level() {
  const l = [-24000];
  for (let v = -1640; v <= 1640; v += 40) l.push(v);
  l.push(24000);
  const n = l.length,
    p = l.flatMap(z => l.flatMap(x => [x, -0.08, z])),
    ix = [];
  for (let k = 0; k < n - 1; k++)
    for (let i = 0; i < n - 1; i++) {
      const a = k * n + i;
      ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  return { p, c: new Array(p.length).fill(1), ix };
}
/** the land with no picture on it */
export function plainLand(q) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(q.p, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(q.c, 3));
  g.setIndex(q.ix);
  return g;
}
