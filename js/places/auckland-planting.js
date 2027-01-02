// Which tree stands where in Auckland. The trees themselves are in auckland-trees.js. No renderer in here.
import { hash } from '../noise.js';

/** private gardens and car parks: kind of tree, and where its share of 0 to 1 ends */
const GARDEN = [
  ['pohutukawa', 0.36],
  ['titoki', 0.68],
  ['planetree', 0.84],
  ['nikau', 1],
];
export const gardenTree = u => GARDEN.find(g => u < g[1])[0];

/** far trees are drawn without palms, which would not show */
export const distant = (size, x, z) => {
  const u = hash(x, z);
  return size + (u < 0.4 ? '_pohutukawa' : u < 0.78 ? '_titoki' : '_planetree');
};

/** along a street, one kind of tree runs from side street to side street, with nīkau among them */
const ROW = ['titoki', 'pohutukawa', 'titoki', 'planetree'];

/** a side street has its own kind of tree on each arm */
export const sideTree = (street, side) => ROW[(street * 2 + (side > 0 ? 3 : 1)) % ROW.length];

/** p: where. big: size against a tree some 20 years old. block: how many side streets come before this one */
export function aklTree(o, rnd, p, y, big, block) {
  const u = rnd(),
    v = Array.from({ length: u > 0.34 ? 6 : 2 }, rnd), // as many draws as before these trees, so the rest of the street stays put
    turn = v[0] * 6.3,
    size = (0.9 + v[1] * 0.22) * big;
  if (u < 0.2) {
    o.at('nikau', p[0], y, p[2], Math.sin(turn), Math.cos(turn), size * 1.05, [1, 1, 1]);
    return;
  }
  const w = size * (0.94 + ((v[1] * 7) % 1) * 0.12),
    q = 0.9 + ((v[0] * 7) % 1) * 0.2,
    warm = 0.96 + ((v[1] * 13) % 1) * 0.1;
  o.at(ROW[block % ROW.length], p[0], y, p[2], Math.sin(turn), Math.cos(turn), [w, size, w], [q * warm, q, q * 0.95]);
}

const TREES = ['titoki', 'pohutukawa', 'planetree', 'nikau'];
/** a street light goes where its pole and its lamp, out over the road, are furthest from the crowns, up to 5 m along from where it would have stood. at: where something stands, by metres along and out */
export function lampSpot(o, at, s) {
  const trees = TREES.flatMap(k => {
    const m = o.inst[k]?.m || [];
    return Array.from({ length: m.length / 16 }, (_, i) => [m[i * 16 + 12], m[i * 16 + 14]]);
  });
  const room = q => Math.min(...[0, 1.8].map(out => {
      const p = at(q, out);
      return Math.min(5, ...trees.map(t => Math.hypot(t[0] - p[0], t[1] - p[2])));
    }));
  let best = s;
  for (const d of [1, -1, 2, -2, 3, -3, 4, -4, 5, -5]) if (room(s + d) > room(best) + 0.3) best = s + d;
  return best;
}

const POLES = ['lampnz', 'signpost', 'signalnz', 'signalnz0', 'powerpole', 'post'];
/** beside a tram stop there is no room for planting strips, so planes stand at the kerb: narrow, and clear of verandahs and trams below 4 m. False where a pole is in the way */
export function kerbTree(o, p) {
  for (const k of POLES) {
    const m = o.inst[k]?.m || [];
    for (let i = 0; i < m.length; i += 16) if (Math.hypot(m[i + 12] - p[0], m[i + 14] - p[2]) < 2.6) return false;
  }
  const u = hash(p[0], p[2]),
    turn = u * 6.3,
    h = 1.02 + ((u * 7) % 1) * 0.12,
    q = 0.92 + ((u * 13) % 1) * 0.16;
  o.at('planetree', p[0], p[1], p[2], Math.sin(turn), Math.cos(turn), [0.66, h, 0.66], [q, q, q * 0.95]);
  return true;
}
