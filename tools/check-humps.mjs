// Speed humps lie across the road they are on, rise no more than a car can take, and keep off junctions and the crossings that are
// drawn with the street. Each driver meets the white teeth on their own side first.
import { Out } from '../js/street/out.js';
import { speedHumps } from '../js/street/humps.js';

const bad = [];
const path = {
  nearest: (x, z) => ({ s: x, x: z, d: Math.hypot(Math.max(0, -50 - x, x - 150), z) }),
  at: () => ({ tx: 1, tz: 0 }),
  pos: (s, x) => [s, x],
};
const strips = [['foot', 3, 1], ['park', 2.2], ['lane', 3.3], ['lane', 3.3], ['park', 2.2], ['foot', 3, 1]];
const layout = () => {
  let x = -8.5;
  return strips.map(([t, w, h]) => ({ t, h, x0: x, x1: (x += w) }));
};
const built = (calm, drive = 'left') => {
  const o = new Out(),
    R = { geo: { calm, roads: [{ k: 'car', w: 8, p: [[20, 30], [20, 90]] }, { k: 'svc', w: 5, one: -1, p: [[60, 40], [100, 40]] }] }, path, L: 100, ext: [50, 50], bl: 8.5, cross: [{ s: 80, hw: 5 }], st: { drive } };
  speedHumps(o, R, { layout });
  o.rise = R.rise;
  return o;
};
const points = (o, m) => Array.from({ length: (o.mesh[m]?.p.length || 0) / 3 }, (_, i) => o.mesh[m].p.slice(i * 3, i * 3 + 3));

const one = built([{ at: [40, 1], k: 'hump' }]),
  road = points(one, 'asphalt');
if (!road.length) bad.push('no hump on the street');
if (road.some(([, , z]) => Math.abs(z) > 3.3)) bad.push('a hump runs under the parked cars');
const high = Math.max(...road.map(p => p[1]));
if (high < 0.06 || high > 0.12) bad.push(`a hump is ${high.toFixed(2)} m high`);
if (!(one.rise(40, 1) > 0.06) || one.rise(44, 1) || one.rise(40, 5)) bad.push('cars do not rise over a hump as they pass');
for (const [drive, side] of [['left', -1], ['right', 1]]) {
  // going along x: on the left is z < 0
  const first = points(built([{ at: [40, 1], k: 'hump' }], drive), 'white').filter(p => p[0] < 39);
  if (!first.length || first.some(p => Math.sign(p[2]) !== side)) bad.push(`the teeth are on the wrong side where people drive on the ${drive}`);
}
if (points(built([{ at: [82, 0], k: 'table' }]), 'asphalt').length) bad.push('a table lies in a junction');
if (points(built([{ at: [20, 0], k: 'table', zebra: 1 }]), 'asphalt').length) bad.push('a table covers a crossing of the street');
const side = points(built([{ at: [20.5, 60], k: 'table', zebra: 1 }]), 'asphalt');
if (!side.length || side.some(p => Math.abs(p[0] - 20) > 4 || Math.abs(p[2] - 60) > 3.5)) bad.push('a table does not lie across its side street');
if (points(built([{ at: [70, 41], k: 'hump' }]), 'white').some(p => p[0] < 70)) bad.push('the teeth on a one-way lane face the wrong way');
if (!points(built([{ at: [70, 41], k: 'bump' }]), 'trim').length) bad.push('no bump in a car park lane');
if (Object.keys(built([{ at: [90, 70], k: 'hump' }]).mesh).length) bad.push('a hump lies where there is no road');
console.log(bad.join('\n') || 'speed humps lie where they should');
if (bad.length) process.exit(1);
