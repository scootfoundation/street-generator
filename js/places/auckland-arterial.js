// Auckland's big divided roads: a grass median with one kind of tree, a narrow concrete median, and lanes that widen out for turning before
// a junction. What the map says about them is read in js/real/turning.js. In metres. No renderer in here.
import { hash } from '../noise.js';

export const ART_TYPES = {
  gmed: { name: 'Grass median with trees', w: 5, min: 1.8, h: 0.15, c: '#8aa860' },
  cmed: { name: 'Concrete traffic island', w: 1.6, min: 0.6, h: 0.15, c: '#a9a8a4' },
  turn: { name: 'Turning lane', w: 3.1, min: 2.8, h: 0, c: '#767a7d', dir: 1 },
};
export const ART_SURF = { gmed: 'lawn', cmed: 'conc', turn: 'asphalt' };

const NOSE = 3.2; // the end of a grass median is paved, as grass does not survive there
const PAVED = 9; // and so is a verge beside a junction, where people wait to cross
const TREES = ['pohutukawa', 'titoki', 'pohutukawa', 'planetree'];
const EVERY = 13; // between trees
const CLEAR = 19; // none this close to a junction, so that drivers can see
export const STOP = 6.4; // the stop line, back from the junction
const SOLID = 30; // the line beside a turning lane is solid this far back, and dashed before that

/** is strip i between two carriageways, with no footway on either side of it? */
const inRoad = (T, i) => T.slice(0, i).some(q => !q.h) && T.slice(i + 1).some(q => !q.h);

export const ART_STRIPS = {
  gmed(c) {
    const { T, i, sa, sb, c0, c1, at, grid, o, W, near, q } = c,
      mid = inRoad(T, i),
      long = mid ? NOSE : PAVED,
      back = mid ? 6.6 : 0; // where raised.js ends an island
    for (const [c, a, b, tip] of [
      [c0, sa + back, sa + back + long, 1],
      [c1, sb - back - long, sb - back, -1],
    ]) {
      if (!c || c.shut) continue;
      const w = at((sa + sb) / 2)[i].x1 - at((sa + sb) / 2)[i].x0,
        e = mid ? Math.max(0.55, w / 2 - 1.4) : 0, // inside the round of the kerb; a wide median is only paved round its signals
        s0 = Math.max(sa, mid && tip > 0 ? a + 0.9 : a), // a piece of road can be shorter than the paving
        s1 = Math.min(sb, mid && tip < 0 ? b - 0.9 : b);
      if (s1 - s0 < 0.3) continue;
      const wide = s => at(s)[i].x1 - at(s)[i].x0 > 2 * e + 0.1;
      if (![s0, (s0 + s1) / 2, s1].every(wide)) continue;
      const n = Math.ceil(s1 - s0),
        rows = Array.from({ length: n + 1 }, (_, k) => s0 + ((s1 - s0) * k) / n);
      grid(
        mid ? 'conc' : 'flags',
        rows,
        s => {
          const l = at(s)[i],
            m = Math.ceil((at((s0 + s1) / 2)[i].x1 - at((s0 + s1) / 2)[i].x0) / 1.5);
          return Array.from({ length: m + 1 }, (_, k) => l.x0 + e + ((l.x1 - l.x0 - 2 * e) * k) / m);
        },
        0.153,
      );
    }
    if (q.w < 2) return;
    const road = Math.floor(hash(c.st.pts[0].x, c.st.pts[0].z) * TREES.length),
      kind = TREES[mid ? road : (road + 1) % TREES.length]; // one kind all along, as they were planted together
    for (let s = Math.ceil(sa / EVERY) * EVERY; s < sb; s += EVERY) {
      const r = at(s)[i],
        w = r.x1 - r.x0,
        u = hash(s, i);
      if (w < 2 || u < 0.12 || near(s, c0?.shut || c1?.shut ? 9 : CLEAR)) continue;
      const p = W(s + (u - 0.5) * 2, (r.x0 + r.x1) / 2, 0.14),
        big = (0.86 + ((u * 7) % 1) * 0.3) * Math.min(1.15, 0.62 + w * 0.09),
        a = u * 6.3,
        g = 0.92 + ((u * 13) % 1) * 0.16;
      o.at(kind, p[0], p[1], p[2], Math.sin(a), Math.cos(a), big, [g, g, g * 0.97]);
    }
  },
  turn(c) {
    const { q, sa, sb, c0, c1, o, W, X, T, i } = c,
      end = q.d > 0 ? sb : sa;
    if (!(q.d > 0 ? c1 : c0) || sb - sa < 16) return;
    const way = turnsTo(T, i, c.R.st.drive !== 'right');
    for (const back of [11, 26]) {
      const s = end - q.d * back;
      if (s > sa + 3 && s < sb - 3 && c.r(s).w > 2.4) arrow(o, W, s, X(s), q.d, way);
    }
  },
};

/** which way a turning lane goes, 1 for right: lanes of the same direction on its left mean it turns right */
export function turnsTo(T, i, left) {
  const q = T[i],
    same = T.map((l, k) => (k !== i && l.d === q.d && /^(lane|bus)$/.test(l.t) ? k : -1)).filter(k => k >= 0);
  if (!same.length) return left ? 1 : -1;
  return same[0] < i === q.d > 0 ? 1 : -1;
}
/** the turning arrow on the sheet of road paint, which bends right; turned over for left */
function arrow(o, W, s, x, d, way) {
  const v = (a, b) => W(s + b * d * 2.9, x + a * d * 0.85, 0.012),
    [l, r] = way > 0 ? [0.75, 1] : [1, 0.75];
  o.quad('decal', v(-1, -1), v(1, -1), v(1, 1), v(-1, 1), [0, 1, 0], [l, 0, r, 0, r, 0.5, l, 0.5]);
}

/** the line between a turning lane and its neighbour, x at s: solid up to the stop line, dashed further back. d is the way its traffic goes */
export function turnLine(line, x, sa, sb, d, opposed) {
  if (opposed) return line('white', sa, sb, x, 0.12);
  const end = d > 0 ? sb : sa,
    far = d > 0 ? sa : sb,
    solid = Math.min(SOLID, Math.abs(end - far));
  line('white', Math.min(end, end - d * solid), Math.max(end, end - d * solid), x, 0.12);
  for (let u = solid + 3; u + 1 < Math.abs(end - far); u += 4) {
    const s = end - d * u;
    line('white', Math.min(s, s - d), Math.max(s, s - d), x, 0.12);
  }
}

/** a median that carries on past a small side street, where nobody may turn across it. c: the piece of road inside that junction */
export function carryOver({ T, at, rows, grid, kerb }) {
  T.forEach((q, i) => {
    if (!/^[gc]med$/.test(q.t) || !inRoad(T, i) || q.w < 0.3) return;
    const edge = k => rows.map(s => [s, k ? at(s)[i].x1 : at(s)[i].x0]);
    grid(ART_SURF[q.t], rows, s => [at(s)[i].x0, at(s)[i].x1], 0.15);
    kerb(edge(0), 0.15);
    kerb(edge(1).reverse(), 0.15);
  });
}

/** traffic signals on the end of a median, facing both ways along the road */
export function medianSignals({ T, at, sa, sb, c0, c1, placeSide, place, blocks }, pole, colour) {
  for (const B of blocks) {
    if (!B.a || B.b === T.length - 1 || !T.slice(B.a, B.b + 1).some(q => /^[gc]med$/.test(q.t))) continue;
    for (const [c, s, d] of [
      [c0, B.s0 + 1.3, 1],
      [c1, B.s1 - 1.3, -1],
    ]) {
      if (!c || c.minor || B.s1 - B.s0 < 2.5) continue;
      const A = at(s);
      placeSide(pole, s, (A[B.a].x0 + A[B.b].x1) / 2, 0.15, d, 1, colour(s));
    }
  }
}

/** cars waiting in the turning lanes when the picture opens */
export function waitingToTurn(R) {
  const out = [];
  for (const c of R.cross)
    if (!c.minor && !c.ghost)
      for (const d of [1, -1]) {
        const s0 = c.s - d * (c.hw + STOP + 0.7);
        R.layout(s0).forEach((q, i) => {
          if (q.t !== 'turn' || q.d !== d || q.w < 2.4) return;
          const n = (hash(c.s + i, d) * 3.6) | 0;
          for (let j = 0; j < n; j++) {
            const s = s0 - d * (2.5 + j * 6.6),
              l = R.layout(s).find(l => l.t === 'turn' && l.d === d && Math.abs(l.x0 + l.x1 - q.x0 - q.x1) < 2),
              r = hash(s, i);
            if (!l || l.w < 2.4) break;
            const x = (l.x0 + l.x1) / 2,
              k = r < 0.4 ? 'hybrid' : r < 0.7 ? 'suv' : r < 0.9 ? 'sedan' : 'van';
            out.push({ k, t: 'turn', d, s, s0: s, x, px: x, tx: x, v: 0, vm: 0, len: 5, r, j: 0, still: 1 });
          }
        });
      }
  return out;
}
