// Which house stands on which outline in an Auckland suburb, and how its section is laid out: where the front boundary, the
// driveway and the garage are. yard.js puts the grass, fences and cars there. Made-up streets, and real ones outside New Zealand,
// have no such houses. No renderer in here.
import { isMotorway } from '../auckland-motorway-types.js';
import { wings } from '../../around/wings.js';
import { styleAt } from './eras.js';
import { STYLES } from './styles.js';
import { choose, doors, house, outhouse } from './house.js';

const HUT = 45; // m²: smaller than this is a garage or a shed
const hash = (x, z, k = 0) => {
  const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453;
  return v - Math.floor(v);
};

/** is this outline on the map a house in a New Zealand suburb? b: one of geo.bld. x, z: its middle. A: m² */
export const isHome = (R, b, x, z, A) => !!R.geo && R.where.nz && A > 13 && A <= 420 && !b.shop && !/mall|industrial|office/.test(b.use || '') && b.lv <= 3 && R.area.at(x, z) === 'suburb';

/** the house on an outline: { q: what it is made of, to: where its street is }. w: as wings.js or the record gives it, with lv, and known if the map itself says so */
function know(R, w) {
  const { geo, path, bl, L, ext } = R,
    kx = 111320 * Math.cos((geo.lat * Math.PI) / 180),
    wide = Math.min(...w.parts.map(p => Math.min(p[2], p[3]))),
    slim = w.area > (w.known ? HUT : 62) && w.area < 95 && (!w.known || w.lv > 1) && wide < (w.known ? 7.5 : 6.3) && w.parts.length < 3,
    q = choose(w, STYLES[styleAt(geo.lat - w.z / 110540, geo.lon + w.x / kx, w.x, w.z, { area: w.area, slim, lv: w.lv })]),
    n = path.nearest(w.x, w.z);
  let best = !isMotorway(R) && n.s > -ext[0] && n.s < L + ext[1] ? { d: n.d, p: path.pos(n.s, 0) } : { d: 1e9 };
  for (const r of geo.roads)
    if (r.k === 'car' || (r.k === 'svc' && best.d > 45))
      for (let i = 1; i < r.p.length; i++) {
        const [a, b] = [r.p[i - 1], r.p[i]],
          [dx, dz] = [b[0] - a[0], b[1] - a[1]],
          f = Math.min(1, Math.max(0, ((w.x - a[0]) * dx + (w.z - a[1]) * dz) / (dx * dx + dz * dz || 1))),
          p = [a[0] + dx * f, a[1] + dz * f],
          d = Math.hypot(p[0] - w.x, p[1] - w.z);
        if (d < best.d - (best.d < bl + 24 ? 8 : 0)) best = { d, p };
      }
  return { q, to: best.p || [w.x, w.z + 1] };
}

/** draws one building of the surroundings if it is a house or a shed. Says whether it did */
export function home(o, R, b) {
  if (b.big || !isHome(R, b, b.x, b.z, b.area)) return false;
  const own = planHomes(R).lots.find(l => Math.hypot(l.b.x - b.x, l.b.z - b.z) < 0.5),
    { q, to } = own || know(R, b);
  if (b.area < HUT) outhouse(o, b, sheds(R, b) || q, to);
  else house(o, b, q, to, !own);
  return true;
}
/** a garage is usually built to match its house */
const sheds = (R, b) => planHomes(R).lots.find(l => l.shed && Math.hypot(l.shed.b.x - b.x, l.shed.b.z - b.z) < 0.5)?.q;

const made = new WeakMap();
const NONE = { lots: [] };
/**
 * { lots: [{ b, q, to, side, a0, a1, s0, s1, near, far, door, drives: [{ s, w, to }], shed, blocked }] } for the houses that front the street.
 *   a0, a1     its section, along the street. s0, s1: the house itself
 *   near, far  how far the house reaches from the middle of the street
 *   drives     to: how far back each goes
 */
export function planHomes(R) {
  if (!R.geo || !R.where.nz || isMotorway(R)) return NONE; // homes beside a motorway face a street of their own
  if (made.has(R)) return made.get(R);
  const plan = { lots: [] };
  made.set(R, plan);
  const { path, bl, L, ext, geo, cross } = R,
    all = [];
  for (const b of geo.bld) {
    const m = b.p[0],
      n = path.nearest(...m);
    if (n.d > bl + 70 || n.s < 1 - ext[0] || n.s > L + ext[1] - 1) continue;
    const w = wings(b.p);
    if (!w) continue;
    const ps = b.p.map(p => path.nearest(...p)),
      side = Math.sign(path.nearest(w.x, w.z).x) || 1,
      xs = ps.map(p => p.x * side),
      ss = ps.map(p => p.s);
    all.push({
      b: { ...w, lv: b.lv, known: b.k },
      side,
      s0: Math.min(...ss),
      s1: Math.max(...ss),
      near: Math.min(...xs),
      far: Math.max(...xs),
      home: isHome(R, b, w.x, w.z, w.area) && w.area >= HUT,
      hut: w.area < HUT && w.area > 13,
    });
  }
  for (const side of [-1, 1]) {
    const mine = all.filter(h => h.side === side && h.near > bl + 0.8).sort((a, b) => a.s0 + a.s1 - b.s0 - b.s1),
      big = mine.filter(h => !h.hut && h.near < bl + 26),
      front = big.filter(h => !big.some(k => k !== h && k.near < h.near - 3 && Math.min(k.s1, h.s1) - Math.max(k.s0, h.s0) > (h.s1 - h.s0) * 0.45));
    front.forEach((h, i) => {
      if (!h.home || R.area.beside((h.s0 + h.s1) / 2, side) !== 'suburb') return;
      const before = front[i - 1],
        after = front[i + 1],
        edge = (gap, own) => own + (gap > 14 ? 5 : gap / 2);
      let a0 = h.s0 * 2 - edge(before ? Math.max(0.2, h.s0 - before.s1) : 99, h.s0),
        a1 = edge(after ? Math.max(0.2, after.s0 - h.s1) : 99, h.s1);
      const mid = (h.s0 + h.s1) / 2;
      for (const c of cross) {
        if (c.s < mid) a0 = Math.max(a0, c.s + c.hw + c.fw);
        else a1 = Math.min(a1, c.s - c.hw - c.fw);
      }
      a0 = Math.max(a0, -ext[0]);
      a1 = Math.min(a1, L + ext[1]);
      if (a1 - a0 < 4) return;
      const lot = { ...h, a0, a1, ...know(R, h.b), drives: [] };
      lot.to = path.pos(mid, 0);
      const d = doors(lot.b, lot.q, lot.to);
      lot.door = path.nearest(...d.door).s;
      drive(R, lot, d, mine);
      plan.lots.push(lot);
    });
  }
  return plan;
}

/** where a section's driveway goes */
function drive({ path, bl }, lot, { garages }, mine) {
  const { a0, a1, s0, s1, near, far } = lot,
    fits = (s, w) => s - w / 2 > a0 + 0.1 && s + w / 2 < a1 - 0.1;
  if (garages.length) {
    for (const g of garages) {
      const s = path.nearest(...g.at).s;
      if (fits(s, g.w)) lot.drives.push({ s, w: g.w + 0.3, to: near + 0.4 });
    }
    if (lot.drives.length) return;
  }
  const beside = [
    { a: a0, b: s0 },
    { a: s1, b: a1 },
  ].map(g => ({ ...g, w: g.b - g.a }));
  // a garage of its own, down the side of the house
  for (const h of mine.filter(h => h.hut && h.b.area > 15 && h.near > near - 2 && h.near < far + 16)) {
    const s = (h.s0 + h.s1) / 2;
    if (s < a0 || s > a1) continue;
    const g = beside.find(g => s > g.a && s < g.b) || beside[s < (s0 + s1) / 2 ? 0 : 1];
    if (g.w < 2.3) continue;
    const w = Math.min(2.9, g.w - 0.2),
      at = Math.min(g.b - w / 2 - 0.1, Math.max(g.a + w / 2 + 0.1, s));
    lot.shed = h;
    lot.drives.push({ s: at, w, to: h.near, bend: s });
    return;
  }
  const g = beside[0].w > beside[1].w ? beside[0] : beside[1];
  if (g.w > 2.5) {
    const w = Math.min(2.8, g.w - 0.3),
      back = mine.find(h => h.home && h.near > far && Math.min(h.s1, a1) - Math.max(h.s0, a0) > 2); // another house behind this one
    lot.drives.push({ s: g === beside[0] ? g.b - w / 2 - 0.2 : g.a + w / 2 + 0.2, w, to: back ? back.near : near + (far - near) * 0.6 });
    return;
  }
  // no room beside it: a place to park in front
  if (near - bl > 4.4) {
    const s = lot.door > (s0 + s1) / 2 ? a0 + 1.9 : a1 - 1.9;
    if (fits(s, 2.6)) lot.drives.push({ s, w: 2.6, to: near - 0.5 });
  }
}

/** what a section's driveway is laid in */
export const paved = l => (hash(l.b.x, l.b.z, 3) < 0.12 ? 'asphalt' : 'drive');

/** driveways for js/street/driveways.js */
export const homeDrives = R => planHomes(R).lots.flatMap(l => l.drives.map(d => ({ s: d.s, side: l.side, w: d.w, m: paved(l) })));

/** is a tree the surroundings would plant here in the way of a driveway, or hiding the front of a house? q: the spot along the street */
export function yardTree(R, q, x, z, r) {
  const side = Math.sign(q.x),
    X = Math.abs(q.x);
  if (X > R.bl + 45) return false;
  const l = planHomes(R).lots.find(l => l.side === side && q.s > l.a0 && q.s < l.a1);
  if (!l) return false;
  if (X < l.far + 1 && q.s > l.s0 - 1 && q.s < l.s1 + 1 && X > l.near - 1) return true;
  if (l.drives.some(d => X < d.to + 1 && Math.abs(q.s - d.s) < d.w / 2 + 0.5)) return true;
  return X < l.near + 1 && (r > 3.2 || hash(x, z, 8) > 0.3);
}
