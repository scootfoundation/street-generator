// The taller buildings between the streets round a place and its famous skyline, in any city. They are read from the map
// in a second request, after the street is on screen.
import { askMaps } from './mapdata.js';
import { inside } from './geom.js';

const NEAR = 900, // closer in, the street's own map data has them
  MIDDLE = 2000,
  FAR = 4500,
  MOST = 900;

const got = new Map(),
  coming = new Map();
const name = at => at.lat.toFixed(5) + ',' + at.lon.toFixed(5);

/** eight floors and up close by, sixteen further out: lower ones would hardly show, and a big city has too many */
function question({ lat, lon }) {
  const here = r => `(around:${r},${lat.toFixed(6)},${lon.toFixed(6)})`,
    ask = (r, metres, floors) =>
      `way${here(r)}[building][height~"^(${metres})([.]|$| )"];` +
      `way${here(r)}[building]["building:levels"~"^(${floors})$"];`;
  return (
    '[out:json][timeout:40];(' +
    ask(MIDDLE, '2[5-9]|[3-9][0-9]|[1-9][0-9][0-9]', '[89]|[1-9][0-9]+') +
    ask(FAR, '[5-9][0-9]|[1-9][0-9][0-9]', '1[6-9]|[2-9][0-9]+') +
    ');out tags geom qt 3000;'
  );
}

/** one building in the form landmarks.js draws: [[bottom, top, roof, roof height, direction, material, wall, roof colour, outline, across]] */
function entry(el, at) {
  const kx = 111320 * Math.cos((at.lat * Math.PI) / 180),
    g = el.geometry;
  if (!g || g.length < 4) return null;
  const P = g.slice(0, -1).map(p => [(p.lon - at.lon) * kx, (at.lat - p.lat) * 110540]),
    x = P.reduce((a, p) => a + p[0], 0) / P.length,
    z = P.reduce((a, p) => a + p[1], 0) / P.length,
    d = Math.hypot(x, z),
    floors = parseFloat(el.tags['building:levels']) * 3.3,
    h = parseFloat(el.tags.height) * (/'|ft/.test(el.tags.height || '') ? 0.3048 : 1) || floors;
  if (!(h > 20 && h < 900) || d < NEAR) return null;
  let area = 0;
  P.forEach((p, i) => {
    const q = P[(i + 1) % P.length];
    area += p[0] * q[1] - q[0] * p[1];
  });
  if (area < 0) P.reverse();
  const glass = el.id % 5 < 2 || h > 90,
    ring = P.flatMap(p => [Math.round((p[0] - x) * 10), Math.round((p[1] - z) * 10)]);
  return { n: '', x, z, d, h, e: null, s: 1, parts: [[0, Math.round(h * 10), '', 0, -1, glass ? 'w' : 'b', '', '', ring, 0]] };
}

export const horizonOf = at => got.get(name(at));

/** never fails: a street without these is still complete */
export function fetchHorizon(at) {
  const k = name(at);
  if (got.has(k)) return Promise.resolve(got.get(k));
  if (!coming.has(k))
    coming.set(
      k,
      askMaps(at.lat, at.lon, 'horizon', question(at), { whole: true, rounds: 1 })
        .then(els => {
          const list = els
            .map(e => entry(e, at))
            .filter(Boolean)
            .sort((a, b) => b.h / b.d - a.h / a.d)
            .slice(0, MOST);
          got.set(k, list);
          return list;
        })
        .catch(e => {
          console.warn('no taller buildings on the horizon', e);
          return [];
        })
        .finally(() => coming.delete(k)),
    );
  return coming.get(k);
}

/** the ones that do not stand where a landmark is drawn already */
export function clearOf(list, sky) {
  const marks = sky.map(q => ({
    x: q.x,
    z: q.z,
    rings: q.parts
      .filter(p => p[0] < 120 && p[2] !== 'L')
      .map(p => Array.from({ length: p[8].length / 2 }, (_, i) => [p[8][i * 2] / 10, p[8][i * 2 + 1] / 10])),
  }));
  return list.filter(
    b => !marks.some(m => Math.hypot(b.x - m.x, b.z - m.z) < 150 && m.rings.some(r => inside(r, b.x - m.x, b.z - m.z))),
  );
}
