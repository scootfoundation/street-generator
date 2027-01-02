// The map round a place, from whichever open map service answers first. Each is a volunteer service that can be slow or
// down, so a second is asked as soon as the first fails or dawdles, and an answer is kept for a week.
import { query } from './osm.js';

/** ovp.dresel.systems splits the world up; Private.coffee has all of it. Not overpass-api.de, which asks public apps to go elsewhere */
const part = (lat, lon) =>
  (lon > 110 && lat < -8) || (lon > 155 && lat < 20) || (lon < -140 && lat < 15)
    ? 'api-oc'
    : lon > -170 && lon < -30
      ? lat > 23 && !(lat < 27 && lon > -80)
        ? 'api-na'
        : lat > 7 && !(lat < 12.6 && lon > -77.3)
          ? 'api-ca'
          : 'api-sa'
      : lat < 36 &&
          lon > -26 &&
          lon < 52 &&
          !(lat > 29 && lon > 34) &&
          !(lat > 12.5 && lon > 42) &&
          !(lat > 34.4 && lon > 20)
        ? 'api-af'
        : (lat > 34 && lon < 45 && !(lat < 42 && lon > 29.5)) || (lat > 42 && lon < 60)
          ? 'api'
          : 'api-as';
const services = (lat, lon) => [
  `https://ovp.dresel.systems/${part(lat, lon)}/interpreter`,
  'https://overpass.private.coffee/api/interpreter',
];

const PATIENCE = 7000, // before asking another service as well
  LIMIT = 45000, // for one answer
  ROUNDS = 2,
  PAUSE = 3000, // between rounds
  KEEP = 7 * 864e5,
  MOST = 24; // a place takes up to two

/** one service's answer. Throws if it is an error, cut short, or has no roads and might only lack this part of the world */
async function ask(url, body, signal, whole) {
  const r = await fetch(url, {
    method: 'POST',
    body,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    signal: AbortSignal.any([signal, AbortSignal.timeout(LIMIT)]),
  });
  if (!r.ok) throw Error(`${new URL(url).host} answered ${r.status}`);
  const d = await r.json();
  if (d.remark) throw Error(`${new URL(url).host}: ${d.remark}`);
  if (!whole && !d.elements?.some(e => e.tags?.highway)) throw Error(new URL(url).host + ' has no roads here');
  return d.elements || [];
}

/** the first good answer. Each service joins when the one before it fails or has had its time */
function race(urls, body, signal, whole) {
  const stop = new AbortController(),
    both = AbortSignal.any([signal, stop.signal]);
  let timer,
    over = false;
  return new Promise((done, fail) => {
    let next = 0,
      open = 0;
    const errors = [];
    const start = () => {
      clearTimeout(timer);
      if (over || next >= urls.length) return;
      const i = next++;
      open++;
      if (next < urls.length) timer = setTimeout(start, PATIENCE);
      ask(urls[i], body, both, whole || i > 0).then(done, e => {
        errors.push(e);
        open--;
        if (signal.aborted || (!open && next >= urls.length)) fail(e);
        else start();
      });
    };
    start();
    signal.addEventListener('abort', () => fail(signal.reason), { once: true });
  }).finally(() => {
    over = true;
    clearTimeout(timer);
    stop.abort();
  });
}

const store = async () => (globalThis.caches ? caches.open('map-data-1').catch(() => null) : null);
const label = (lat, lon, what) => `https://map.invalid/${what}/${lat.toFixed(5)},${lon.toFixed(5)}`;

async function kept(key) {
  const r = await (await store())?.match(key).catch(() => null);
  if (!r || Date.now() - r.headers.get('x-at') > KEEP) return null;
  return r.json().catch(() => null);
}
async function keep(key, data) {
  const c = await store();
  if (!c) return;
  try {
    const all = await c.keys();
    for (const k of all.slice(0, Math.max(0, all.length - MOST + 1))) await c.delete(k);
    await c.put(key, new Response(JSON.stringify(data), { headers: { 'x-at': Date.now() } }));
  } catch {} // no room: it is only a shortcut
}

export const mapData = (lat, lon, signal) => askMaps(lat, lon, 'street', query(lat, lon), { signal });

/** any question about a place, filed under `what`. whole: an answer without roads is a good answer */
export async function askMaps(
  lat,
  lon,
  what,
  text,
  { signal = new AbortController().signal, whole = false, rounds = ROUNDS } = {},
) {
  const key = label(lat, lon, what),
    old = await kept(key);
  if (old) return old;
  const body = 'data=' + encodeURIComponent(text);
  for (let i = 1; ; i++) {
    try {
      const d = await race(services(lat, lon), body, signal, whole);
      keep(key, d);
      return d;
    } catch (e) {
      if (signal.aborted || i === rounds) throw e;
      console.warn('no map service answered, asking again', e);
      await new Promise(r => setTimeout(r, PAUSE));
    }
  }
}
