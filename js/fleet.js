// Which car is which: a mix of models and colours where no car is the twin of one beside it. Pure numbers, no renderer.
import { chance } from './strewn.js';

/** every car that may stand at a kerb or drive past, except taxis, trucks and buses. See tools/cars-list.mjs for what each is */
export const isCar = k => /^(sedan|hybrid|suv|van|pickup|compact|wagon|mover|workvan|ute)(_lo)?$/.test(k);

const MODELS = { hybrid: 0.3, sedan: 0.26, suv: 0.28, pickup: 0.05, van: 0.05 };
/** Auckland: small Japanese hatchbacks, small SUVs and utes, with some wagons, people movers and work vans. Our estimate, not a count */
const MODELS_NZ = { compact: 0.19, hybrid: 0.17, suv: 0.2, sedan: 0.11, wagon: 0.07, mover: 0.04, ute: 0.12, workvan: 0.1 };
/** paint, as light reflected, and how common it is: in general, and in New Zealand, where more are white or silver */
const PAINT = [
  [[0.78, 0.79, 0.78], 0.18, 0.25],
  [[0.48, 0.5, 0.52], 0.15, 0.19],
  [[0.2, 0.22, 0.24], 0.14, 0.14],
  [[0.012, 0.013, 0.016], 0.13, 0.12],
  [[0.035, 0.055, 0.12], 0.09, 0.07],
  [[0.24, 0.015, 0.02], 0.08, 0.07],
  [[0.1, 0.2, 0.32], 0.07, 0.07],
  [[0.05, 0.06, 0.065], 0.05, 0.03],
  [[0.36, 0.33, 0.27], 0.04, 0.02],
  [[0.03, 0.09, 0.06], 0.03, 0.01],
  [[0.5, 0.09, 0.02], 0.02, 0.01],
  [[0.3, 0.42, 0.44], 0.02, 0.02],
];
/** work vehicles are mostly white: how much likelier than for other cars */
const WHITER = { workvan: 12, van: 4, ute: 2, pickup: 2 };
const isNZ = R => R.st.place === 'auckland' || R.geo?.cc === 'nz';
const FAR = 32; // metres within which two cars are seen together
const cell = (x, z) => Math.floor(x / FAR) + ',' + Math.floor(z / FAR);
const note = (seen, q) => {
  const at = cell(q.x, q.z);
  if (!seen.has(at)) seen.set(at, []);
  seen.get(at).push(q);
};

const hue = ([r, g, b]) => (Math.max(r, g, b) < Math.min(r, g, b) * 1.45 ? 'grey' : b >= Math.max(r, g) ? 'blue' : r > g ? 'red' : 'green');

/** picks a model and a paint for each car in turn, { x, z, r }, unlike those already chosen near it. */
function choose(cars, nz, seen = new Map()) {
  const share = Object.entries(nz ? MODELS_NZ : MODELS);
  for (const v of cars) {
    const by = [];
    for (const i of [-1, 0, 1])
      for (const j of [-1, 0, 1])
        for (const q of seen.get(cell(v.x + i * FAR, v.z + j * FAR)) || []) {
          const close = Math.max(0, 1 - Math.hypot(q.x - v.x, q.z - v.z) / FAR) ** 2;
          if (close > 0) by.push([q, close]);
        }
    const best = (list, like, salt) =>
      list
        .map(([value, often], i) => {
          const twins = by.reduce((a, [q, close]) => a + close * like(q, value), 0);
          return [value, Math.log(chance(v.r * 97, i * 3.1, salt) + 1e-6) / (often * Math.exp(-twins))];
        })
        .sort((a, b) => b[1] - a[1])[0][0];
    v.k = best(share, (q, k) => (q.k === k ? 1.8 : 0), 91);
    const paints = PAINT.map(([c, often, here], i) => [c, (nz ? here : often) * (i ? 1 : WHITER[v.k] || 1)]);
    // two white cars together are ordinary; two of one model in the same paint look like a copy
    v.paint = best(paints, (q, c) => (q.k === v.k && q.paint === c ? 30 : hue(c) === 'grey' ? +(q.paint === c) * 0.7 : hue(q.paint) === hue(c) ? 4 : 0), 92);
    note(seen, v);
  }
}

/** the cars standing still: gives each the model and paint it will have, once everything that places one is done */
export function restock(o, R) {
  const cars = [];
  for (const k of Object.keys(o.inst).filter(isCar)) {
    const q = o.inst[k];
    for (let i = 0; i < q.cell.length; i++) {
      const m = q.m.slice(i * 16, i * 16 + 16);
      cars.push({ m, cell: q.cell[i], x: m[12], z: m[14], r: chance(Math.round(m[12]), Math.round(m[14]), 90) });
    }
    delete o.inst[k];
  }
  // those outside the street first, so that what is parked in the street can't change them from one design to another
  const own = new Map(cars.map(v => [v, Math.abs(R.path.nearest(v.x, v.z).x) < R.bl]));
  cars.sort((a, b) => own.get(a) - own.get(b) || a.x - b.x || a.z - b.z);
  choose(cars, isNZ(R));
  for (const v of cars) o.put(v.k, v.m, v.paint, v.cell);
  o.cars = cars;
}

/** is this street in Auckland? Its buses run nowhere else */
const inAuckland = R => R.st.place === 'auckland' && (!R.geo || (Math.abs(R.geo.lat + 36.9) < 0.7 && Math.abs(R.geo.lon - 174.8) < 0.7));
/** the buses of an Auckland street in its own colours, drawn in places/auckland-bus.js: two in five are double deckers */
function localBuses(R, veh) {
  if (!inAuckland(R)) return;
  for (const v of veh) if (v.k === 'bus') v.k = (v.r * 97) % 1 < 0.4 ? 'busnz2' : 'busnz';
}

/** the moving cars, which must also differ from those parked beside them when the picture opens */
export function mixed(R, veh, parked = []) {
  localBuses(R, veh);
  const cars = veh.filter(v => isCar(v.k)).sort((a, b) => a.s - b.s);
  const seen = new Map();
  for (const q of parked) note(seen, q);
  const spots = cars.map(v => {
    const [x, z] = R.path.pos(v.s, v.x);
    return { x, z, r: v.r };
  });
  choose(spots, isNZ(R), seen);
  spots.forEach((q, i) => Object.assign(cars[i], { k: q.k, paint: q.paint }));
}

/** the cars standing at the kerb: [{ k: which model, m: where it stands }], those nearest the street first */
export const parkedCars = (o, path) => {
  const off = m => {
    const q = path.nearest(m[12], m[14]);
    return Math.hypot(path.pos(q.s, 0)[0] - m[12], path.pos(q.s, 0)[1] - m[14]);
  };
  return Object.keys(o.inst)
    .filter(k => isCar(k) || /^(truck|taxi|cab)$/.test(k))
    .flatMap(k => o.inst[k].cell.map((_, i) => ({ k, m: o.inst[k].m.slice(i * 16, i * 16 + 16) })))
    .map(q => ({ ...q, off: off(q.m) }))
    .sort((a, b) => a.off - b.off);
};
