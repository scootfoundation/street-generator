// A real street opened by its position alone, without the globe: for the test pages (js/open.js), cloud renders and checks.
import { PACKS, apply } from './packages.js';
import { addPlace } from './store.js';
import { heights, mapData } from './fetch.js';
import { readPlace } from './osm.js';
import { regionAt } from './regions.js';

const COUNTRY = { nyc: 'us' }; // every other region opened so far is in New Zealand

/**
 * at: 'lat,lon'. pack: what to put on it (packages.js), or nothing for the street as it is today.
 * map: address of a saved answer from the map service, so that looking twice does not ask twice. flat: leave the hills out
 */
export async function placeStreet(at, { pack, map, flat, length } = {}) {
  const [lat, lon] = at.split(',').map(Number);
  if (!isFinite(lat) || !isFinite(lon)) throw Error('a place is two numbers: latitude,longitude');
  const [els, high] = await Promise.all([
    map ? fetch(map).then(r => r.json()).then(d => d.elements) : mapData(lat, lon),
    flat ? null : heights(lat, lon).catch(() => null),
  ]);
  const region = regionAt(lat, lon)?.id,
    { st, geo, error } = readPlace(els, { lat, lon, cc: region ? COUNTRY[region] || 'nz' : '', ...(length ? { length } : {}) });
  if (error) throw Error(error);
  geo.heights = high;
  st.real = addPlace(at, geo);
  if (PACKS[pack]) apply(st, geo, PACKS[pack].o);
  return st;
}
