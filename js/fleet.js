// Which car is which: a mix of models and colours where no car is the twin of one beside it. Pure numbers, no renderer.
import { chance } from './strewn.js';

const MODELS = { hybrid: 0.3, sedan: 0.26, suv: 0.28, pickup: 0.08, van: 0.08 };
const MODELS_NZ = { hybrid: 0.28, sedan: 0.2, suv: 0.3, pickup: 0.14, van: 0.08 };
/** paint, as light reflected, and how common it is */
const PAINT = [
  [[0.78, 0.79, 0.78], 0.18],
  [[0.48, 0.5, 0.52], 0.15],
  [[0.2, 0.22, 0.24], 0.14],
  [[0.012, 0.013, 0.016], 0.13],
  [[0.035, 0.055, 0.12], 0.09],
  [[0.24, 0.015, 0.02], 0.08],
  [[0.1, 0.2, 0.32], 0.07],
  [[0.05, 0.06, 0.065], 0.05],
  [[0.36, 0.33, 0.27], 0.04],
  [[0.03, 0.09, 0.06], 0.03],
  [[0.5, 0.09, 0.02], 0.02],
  [[0.3, 0.42, 0.44], 0.02],
];

/** the moving cars: picks each one's model and paint so that those around it differ. Only cars of one length change places */
export function mixed(veh, nz) {
  const share = nz ? MODELS_NZ : MODELS;
  const cars = veh.filter(v => v.k in share).sort((a, b) => a.s - b.s);
  const near = [];
  for (const v of cars) {
    const by = near.filter(q => Math.abs(q.s - v.s) < 26 && Math.abs(q.x - v.x) < 9);
    const best = (list, same, salt) =>
      list
        .map(([value, often], i) => {
          const twins = by.filter(q => same(q) === value).length;
          return [value, Math.log(chance(v.r * 97, i * 3.1, salt) + 1e-6) / often - twins * 9];
        })
        .sort((a, b) => b[1] - a[1])[0][0];
    v.k = best(Object.entries(share), q => q.k, 91);
    v.paint = best(PAINT, q => q.paint, 92);
    near.push(v);
    if (near.length > 24) near.shift();
  }
}

/** the cars standing at the kerb: [{ k: which model, m: where it stands }] */
export const parkedCars = o =>
  ['hybrid', 'sedan', 'suv', 'pickup', 'van', 'truck', 'taxi', 'cab'].flatMap(k => {
    const m = o.inst[k]?.m || [];
    return Array.from({ length: m.length / 16 }, (_, i) => ({ k, m: m.slice(i * 16, i * 16 + 16) }));
  });
