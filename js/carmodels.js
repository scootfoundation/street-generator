// The cars: models by others, made into assets/cars.bin by tools/make-cars.mjs (see CREDITS.txt). The bus is ours, in bus.js.
// Each is a short list of parts, { g: shape, m: name of a material in materials.js }, and name_lo is the same car from a distance.
import * as T from 'three';
import { place } from './figures.js';
import { openPack } from './unpack.js';

const FILES = new URL('../assets/', import.meta.url);
export const loadCars = async () => {
  const [info, bin] = await Promise.all([
    fetch(new URL('cars.json', FILES)).then(r => r.json()),
    fetch(new URL('cars.bin', FILES)).then(r => openPack(r)),
  ]);
  return { info, bin };
};

const pad = n => n + ((4 - (n % 4)) % 4);
/** every car, by name */
export function carModels({ info, bin }) {
  const out = {};
  for (const [name, { parts, seats }] of Object.entries(info.cars)) {
    let o = 0;
    const take = (K, n) => {
      o = pad(o);
      const a = new K(bin[name], o, n);
      o += a.byteLength;
      return a;
    };
    out[name] = parts.map(({ m, v, i }) => {
      const ix = take(Uint16Array, i);
      const P = take(Int16Array, v * 3);
      const N = take(Int8Array, v * 3);
      const C = take(Int16Array, v);
      const g = new T.BufferGeometry();
      g.setIndex(new T.BufferAttribute(ix, 1));
      g.setAttribute('position', new T.BufferAttribute(Float32Array.from(P, x => x / 4000), 3));
      g.setAttribute('normal', new T.BufferAttribute(Float32Array.from(N, x => x / 127), 3));
      const col = new Float32Array(v * 3);
      for (let k = 0; k < v; k++) col.set(info.colours[C[k]], k * 3);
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
export const otherSide = P =>
  Object.fromEntries(
    Object.entries(P).map(([k, l]) => [k, /^(hybrid|sedan|suv|van|pickup|truck)(_lo)?$/.test(k) ? l.map(mirrored) : l]),
  );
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
