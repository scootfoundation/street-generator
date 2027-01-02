// Surroundings measured beforehand for a few places: real roofs, heights and trees, from tools/survey.
// One file a place in assets/around. A place without one gets its surroundings from the map alone (see record.js).
const PLACES = [[-36.876, 174.75102, 'valley-road']],
  got = new Map(),
  coming = new Map();
const nameOf = at => at && PLACES.find(p => Math.abs(p[0] - at.lat) < 1e-5 && Math.abs(p[1] - at.lon) < 1e-5)?.[2];

/** the survey of a place if it is here. undefined: not fetched yet. null: there is none */
export const surveyed = at => {
  const n = nameOf(at);
  return n ? got.get(n) : null;
};
/** fetch it. Never fails: a street without its survey still has surroundings */
export function fetchSurvey(at) {
  const n = nameOf(at);
  if (!n || got.has(n)) return Promise.resolve();
  if (!coming.has(n))
    coming.set(
      n,
      fetch(`assets/around/${n}.json`, { signal: AbortSignal.timeout(20000) })
        .then(r => (r.ok ? r.json() : Promise.reject(Error(r.status))))
        .then(unpack)
        .catch(e => (console.warn('no survey', e), null))
        .then(s => got.set(n, s)),
    );
  return coming.get(n);
}

/** hand over a survey read some other way, for checks that run without a browser */
export const putSurvey = (name, d) => got.set(name, unpack(d));

const ints = s => new Int16Array(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer);
const line = l => {
  const p = [];
  for (let i = 0, x = 0, z = 0; i < l.length; i += 2) p.push([(x += l[i]) / 5, (z += l[i + 1]) / 5]);
  return p;
};
const sq = v => (v / 255 < 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);

/** colour of a roof from its colour in an aerial photo, which is brighter and greyer than the paint: haze lies over it all.
 * Making a red redder must not make it brighter too, or it turns salmon pink in the sun */
const paint = (...c) => {
  const k = c.map(v => Math.max(0.01, v - 0.035) * 0.72),
    m = (k[0] + k[1] + k[2]) / 3,
    top = Math.max(...k),
    dim = top / (m + (top - m) * 1.7);
  return k.map(v => Math.max(0.01, (m + (v - m) * 1.7) * dim));
};

/** the stored numbers back to metres and colours. tools/survey/pack.mjs writes them */
export function unpack(d) {
  const T = ints(d.trees),
    B = ints(d.bld),
    trees = [],
    bld = [];
  for (let i = 0; i < T.length; i += 4)
    trees.push({ x: T[i] / 10, z: T[i + 1] / 10, h: (T[i + 2] & 255) / 4, r: (T[i + 2] >> 8 & 255) / 10, tone: (T[i + 3] & 255) / 100, warm: ((T[i + 3] >> 8) & 255) / 100 });
  for (let i = 0; i < B.length; ) {
    const [x, z, a, eave, rise, rg, bf, n] = B.subarray(i, i + 8),
      parts = [];
    i += 8;
    for (let k = 0; k < n; k++, i += 4) parts.push([...B.subarray(i, i + 4)].map(v => v / 10));
    bld.push({ x: x / 10, z: z / 10, c: Math.cos(a / 1e4), s: Math.sin(a / 1e4), eave: eave / 10, rise: rise / 20, roof: paint(sq(rg & 255), sq((rg >> 8) & 255), sq(bf & 255)), big: !!(bf >> 8 & 1), parts });
  }
  return { half: d.half, reg: d.reg, roads: d.roads.map(([k, w, p]) => ({ k, w: w / 10, p: line(p) })), land: d.land.map(([k, p]) => ({ k, p: line(p) })), trees, bld };
}
