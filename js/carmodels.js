// The cars: models by others, made into assets/cars.bin by tools/make-cars.mjs (see CREDITS.txt). Auckland's buses are in
// assets/buses.bin, made the same way by tools/make-buses.py. New York's bus is ours, in bus.js.
// Each is a short list of parts, { g: shape, m: name of a material in materials.js }, and name_lo is the same car from a distance.
import { getFile } from './keep-trying.js';
import * as T from 'three';
import { place } from './figures.js';
import { isCar } from './fleet.js';
import { askedToo } from './when-asked.js';

const FILES = new URL('../assets/', import.meta.url);
export const loadCars = () => load('cars');
/** Auckland's buses, made by tools/make-buses.py */
export const loadBuses = () => load('buses');
async function load(name) {
  const at = f => new URL(f, FILES).href,
    unzip = r => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),
    [info, bin] = await Promise.all([getFile(at(name + '.json'), r => r.json()), getFile(at(name + '.bin'), unzip)]);
  return { info, bin: new Uint8Array(bin) };
}

/** reads the file from the start: take(kind of array, how many groups, numbers in a group) */
export function reader(bin) {
  let o = 0;
  return (K, count, wide) => {
    const n = count * wide;
    const out = new K(n);
    for (let q = 0, k = o; q < wide; q++)
      for (let i = 0, sum = 0; i < count; i++, k++) {
        const z = bin[k] | (bin[k + n] << 8);
        sum += (z >>> 1) ^ -(z & 1);
        out[i * wide + q] = sum;
      }
    o += n * 2;
    return out;
  };
}

/** every car, by name */
export function carModels({ info, bin }) {
  const take = reader(bin);
  const out = {};
  for (const [name, { parts, seats }] of Object.entries(info.cars)) {
    out[name] = parts.map(({ m, v, i }) => {
      const ix = take(Uint16Array, i, 1);
      const P = take(Int16Array, v, 3);
      const N = take(Int16Array, v, 3);
      const C = take(Int16Array, v, 1);
      const col = new Float32Array(v * 3);
      for (let k = 0; k < v; k++) col.set(info.colours[C[k]], k * 3);
      const g = new T.BufferGeometry();
      g.setIndex(new T.BufferAttribute(ix, 1));
      g.setAttribute('position', new T.BufferAttribute(Float32Array.from(P, x => x / 4000), 3));
      g.setAttribute('normal', new T.BufferAttribute(Float32Array.from(N, x => x / 127), 3));
      g.setAttribute('color', new T.BufferAttribute(col, 3));
      g.setAttribute('uv', new T.BufferAttribute(new Float32Array(v * 2), 2));
      return { g, m };
    });
    if (!seats) continue;
    const X = {};
    for (const s of seats) place(X, ...s);
    out[name].at(-1).g.userData.places = X.places;
  }
  return out;
}

/** the same vehicles with the driver on the other side, for places that drive on the left (the bus has its own version) */
export function otherSide(P) {
  const turn = (k, l) => (isCar(k) || /^truck/.test(k) ? l.map(mirrored) : l);
  return askedToo(P, Object.fromEntries(Object.entries(P).map(([k, l]) => [k, turn(k, l)])), turn);
}
function mirrored(p) {
  const g = p.g.clone();
  const { position, normal } = g.attributes;
  for (const a of [position, normal]) for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i));
  const ix = g.index;
  for (let i = 0; i < ix.count; i += 3) {
    const t = ix.getX(i);
    ix.setX(i, ix.getX(i + 1));
    ix.setX(i + 1, t);
  }
  g.userData = { ...p.g.userData };
  if (g.userData.places) g.userData.places = g.userData.places.map(q => ({ ...q, x: -q.x }));
  return { ...p, g };
}
