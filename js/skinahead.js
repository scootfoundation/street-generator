// Makes the usual materials in workers, away from the page, while the files download. skins.js picks them up.
// Nothing here needs the 3D library.
import { MATTER } from './matter.js';

/** finished by a worker, still plain pictures: by skinId() of skinwork.js */
export const drawn = new Map();

// what each worker makes, in this order: first what needs no file. Road paint stays with the asphalt it lies on
const SHARES = [
  ['tactileY', 'tactile', 'lining', 'tile', 'asphalt', 'white', 'bike', 'flags'],
  ['plaster', 'trim', 'stone', 'precast', 'brick', 'brick_r', 'pavers'],
  ['iron', 'track', 'sheet', 'weather', 'brick_w', 'brick_painted', 'plaza'],
];

let all = null;
/** starts the workers, once. Called before the 3D view itself is loaded, so that they are well on their way by then */
export function startSkins() {
  if (all || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return;
  const some = Math.max(1, Math.min(SHARES.length, (navigator.hardwareConcurrency || 2) - 1)),
    shares = Array.from({ length: some }, () => []);
  SHARES.forEach((s, i) => shares[i % some].push(...s));
  all = Promise.all(shares.map(s => work(s).catch(e => console.warn('made on the page instead:', e?.message || e))));
}
/** resolves when the workers are done, and never fails */
export const skinsReady = () => all;

function work(names) {
  const w = new Worker(new URL('./skinworker.js', import.meta.url), { type: 'module' });
  let left = names.length;
  return new Promise((done, fail) => {
    w.onerror = e => fail(Error(e.message || 'the worker did not start'));
    w.onmessage = ({ data }) => {
      if (data.error) return fail(Error(data.error));
      drawn.set(data.id, data.r);
      if (!--left) done();
    };
    w.postMessage(names.map(k => MATTER[k]));
  }).finally(() => w.terminate());
}
