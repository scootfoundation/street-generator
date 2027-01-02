// The front of every section along an Auckland suburban street: lawn, driveway, fence or hedge, letterbox, shrubs and the car at
// home. Where each goes is worked out in plan.js; which kind of fence suits which house is in styles.js. No renderer in here.
import { paved, planHomes } from './plan.js';
import { underneath } from '../../street/on-bridge.js';
import { lin } from '../../around/regions.js';

const CARS = ['#d8d9d8', '#e9e8e4', '#b9bdc0', '#7c8186', '#40464a', '#1c1d20', '#33415c', '#7d1f22', '#5c7d99'].map(lin);
const TIMBER = ['#9a9185', '#8a8378', '#a58d72', '#8c7a66', '#6f6a63', '#a39c92'].map(lin);
const WHITE = [0.8, 0.8, 0.77];
const DARK = [0.05, 0.055, 0.06];
const LID = [[0.55, 0.03, 0.03], [0.75, 0.55, 0.03]];
const STEP = 2; // metres between points of a lawn, close enough to follow a slope

const hash = (x, z, k = 0) => {
  const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453;
  return v - Math.floor(v);
};

export function layYards(o, R) {
  const { lots } = planHomes(R),
    { path, bl } = R;
  const edge = underneath(R) ? bl + 0.14 : bl; // beside a bridge the yards lie on the land below, not on its deck
  for (const l of lots) {
    const u = k => hash(l.b.x, l.b.z, k),
      P = (s, x, y = 0) => {
        const p = path.pos(s, Math.max(x, edge) * l.side);
        return [p[0], y, p[1]];
      },
      /** a flat piece from a to b along the street and from x0 to x1 back from it */
      flat = (m, a, b, x0, x1, y, col, bend = 0) => {
        const n = Math.max(1, Math.ceil((b - a) / STEP)),
          k = Math.max(1, Math.ceil((x1 - x0) / STEP)),
          ease = t => bend * t * t * (3 - 2 * t);
        for (let i = 0; i < n; i++)
          for (let j = 0; j < k; j++) {
            const at = (e, f) => [a + ((b - a) * (i + e)) / n + ease((j + f) / k), x0 + ((x1 - x0) * (j + f)) / k],
              q = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)];
            if (l.side > 0) q.reverse();
            o.quad(m, ...q.map(([s, x]) => P(s, x, y)), [0, 1, 0], q.flatMap(([s, x]) => [x, s]), col);
          }
      },
      along = (name, s, x, y, turn, size, col) => {
        // put something down, its length along the street, or turned a quarter to run back from it
        const p = P(s, x, y),
          f = path.at(s),
          [dx, dz] = turn ? [f.tx * turn, f.tz * turn] : [f.tz * l.side, -f.tx * l.side];
        o.at(name, p[0], p[1], p[2], dx, dz, size, col);
      };
    const green = 0.86 + u(20) * 0.3,
      back = l.far + 5;
    flat('turf', l.a0, l.a1, bl, back, 0.1, [green * (0.95 + u(21) * 0.15), green, green * 0.94]);
    for (const d of l.drives) {
      const tone = 0.86 + 0.2 * (Math.abs(Math.sin(d.s * 12.9 + l.side)) % 1);
      flat(paved(l), d.s - d.w / 2, d.s + d.w / 2, bl, d.to, 0.135, [tone, tone, tone], 0);
      const long = d.to - bl;
      if (long > 4.6 && u(22) < 0.6) {
        const s = d.w > 4 ? d.s + (u(23) < 0.5 ? -1.25 : 1.25) : d.s,
          k = u(24);
        along(k < 0.35 ? 'suv' : k < 0.7 ? 'hybrid' : 'sedan', s, bl + 2.5 + Math.max(0, Math.min(long - 5.2, 6)) * u(25), 0.135, 0, 1, CARS[(u(26) * CARS.length) | 0]);
      }
    }
    const path1 = l.near - bl > 2 && !l.drives.some(d => Math.abs(d.s - l.door) < d.w / 2 + 1);
    if (path1) flat('drive', l.door - 0.55, l.door + 0.55, bl, l.near - 0.8, 0.13, [0.95, 0.94, 0.92]);
    fence(o, l, { u, along, path1, R, P });
    garden(l, { u, along, path1 });
    const d = l.drives[0];
    if (d) {
      const e = d.s + (d.s > (l.s0 + l.s1) / 2 ? -1 : 1) * (d.w / 2 + 0.35);
      along('letterbox', e, bl + 0.35, 0.1, 0, [1, 0.85 + u(30) * 0.25, 1], u(31) < 0.5 ? DARK : WHITE);
      if (u(32) < 0.3) for (const i of [0, 1]) along('wheelie', e + Math.sign(e - d.s) * (0.8 + i * 0.68), bl + 0.6, 0.1, 0, 1, LID[i]);
    }
  }
}

/** the front boundary, with gaps for the drive and the path, and palings down one side between this section and the next */
function fence(o, l, { u, along, path1, R, P }) {
  const { bl } = R,
    gaps = l.drives.map(d => [d.s - d.w / 2 - 0.15, d.s + d.w / 2 + 0.15]);
  if (path1) gaps.push([l.door - 0.6, l.door + 0.6]);
  gaps.sort((a, b) => a[0] - b[0]);
  const runs = [];
  let at = l.a0 + 0.1;
  for (const [a, b] of gaps) {
    if (a - at > 0.5) runs.push([at, a]);
    at = Math.max(at, b);
  }
  if (l.a1 - 0.1 - at > 0.5) runs.push([at, l.a1 - 0.1]);
  const timber = TIMBER[(u(40) * TIMBER.length) | 0],
    row = (name, a, b, each, x, h, col) => {
      const n = Math.max(1, Math.round((b - a) / each));
      for (let i = 0; i < n; i++) along(name, a + ((b - a) * (i + 0.5)) / n, x, 0.08, 0, [(b - a) / n / each, h, 1], col);
    },
    kind = l.q.fence;
  for (const [a, b] of runs) {
    if (kind === 'paling') row('palings', a, b, 2, bl + 0.12, 0.7 + u(41) * 0.35, timber);
    if (kind === 'picket') row('pickets', a, b, 1.8, bl + 0.12, 1, WHITE);
    if (kind === 'rail') row('rails', a, b, 2, bl + 0.12, 1, DARK);
    if (kind === 'hedge') row('hedge', a, b, 1, bl + 0.48, 0.75 + u(42) * 0.6, [0.85 + u(43) * 0.35, 1, 0.8 + u(44) * 0.3]);
    if (kind === 'wall') {
      const h = 0.55 + u(45) * 0.55,
        n = Math.max(1, Math.round((b - a) / 3)),
        [m, c] = l.q.wall === 'brick' ? [l.q.brick.m, l.q.brick.c] : ['plaster', l.q.colour];
      for (let i = 0; i < n; i++) {
        const [s0, s1] = [a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n],
          w = s1 - s0,
          f = R.path.at((s0 + s1) / 2),
          out = [f.tz * l.side, 0, -f.tx * l.side]; // towards the road
        for (const [x, d] of [[bl + 0.06, 1], [bl + 0.24, -1]]) {
          const q = [P(s0, x, -0.3), P(s1, x, -0.3), P(s1, x, h), P(s0, x, h)];
          if (d * l.side > 0) q.splice(0, 4, q[1], q[0], q[3], q[2]);
          o.quad(m, ...q, out.map(v => v * d), [s0, 0, s0 + w, 0, s0 + w, h, s0, h], c);
        }
        along('box', (s0 + s1) / 2, bl + 0.28, h, 0, [w, 0.05, 0.26], [0.5, 0.49, 0.46]);
      }
    }
  }
  // between neighbours: full height beside the house, lower or open in front of it
  const from = kind === 'paling' ? bl + 0.2 : Math.min(l.near + 0.5, bl + 3 + u(46) * 6);
  for (let x = from + 1; x < l.far + 5; x += 2) along('palings', l.a1, x, 0.06, 1, [1, x < l.near - 1 ? 0.75 : 1.02, 1], timber);
}

/** shrubs along the front of the house and by the boundary, and a small tree on some lawns */
function garden(l, { u, along, path1 }) {
  const clear = s => !l.drives.some(d => Math.abs(s - d.s) < d.w / 2 + 0.7) && !(path1 && Math.abs(s - l.door) < 1.1);
  const tint = k => [0.72 + u(k) * 0.35, 0.85 + u(k + 1) * 0.2, 0.68 + u(k + 2) * 0.3];
  if (u(50) < 0.75)
    for (let s = l.s0 + 0.6, i = 0; s < l.s1 - 0.4; s += 0.9 + u(51 + i) * 1.6, i++) {
      if (!clear(s) || Math.abs(s - l.door) < 1.3 || u(70 + i) < 0.25) continue;
      const k = 0.35 + u(90 + i) * 0.45;
      along(u(110 + i) < 0.5 ? 'bushA' : 'bushB', s, l.near - 0.75, 0.08, u(130 + i) < 0.5 ? 1 : -1, [k * 1.1, k, k * 1.1], tint(150 + i));
    }
}
