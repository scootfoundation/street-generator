// Which places each asset is right for, and what a place has, borrows and lacks. No renderer and nothing to load.
// `node tools/suits.mjs wellington` prints it. `node tools/check.mjs suits` fails when an asset has no label.
//
// To label something you add, put one line in the file it belongs to in js/suits/:
//   name: ['nz', 'signals', 'a note'],   where it is right, which need it meets (js/suits/needs.js), and a note if one helps
//   name: 'anywhere',                    where it is right, for things no place would miss
// Give the widest area where it is truly right (js/suits/areas.js). Several areas have a space between them. A ? means not sure:
// 'auckland nz?' is right in Auckland and may be in the rest of New Zealand.
// Names: a model by its own name; "surface:", "strip:", "building:", "signs:", "plates:" and "mark:" for the rest. One label covers
// every version of a thing: bin_lo, blob_titoki and white_old use the labels of bin, titoki and white.
import { AREAS, around } from './suits/areas.js';
import { NEEDS } from './suits/needs.js';
import poles from './suits/poles.js';
import road from './suits/road.js';
import vehicles from './suits/vehicles.js';
import footpath from './suits/footpath.js';
import buildings from './suits/buildings.js';
import carparks from './suits/carparks.js';

export { AREAS, NEEDS, around };
export const FILES = { poles, road, vehicles, footpath, buildings, carparks };

/** every label, read: { name, areas: [[area, sure]], need, note } */
export const LABELS = new Map();
for (const list of Object.values(FILES))
  for (const [name, label] of Object.entries(list)) {
    const [where, need, note] = [label].flat();
    const areas = where.split(' ').map(a => [a.replace('?', ''), !a.endsWith('?')]);
    LABELS.set(name, { name, areas, need, note });
  }

/** the label of an asset, or of the thing it is a version of */
export function labelOf(name) {
  const plain = name.replace(/_(lo|fresh|old)$/, '').replace(/^(far)?blob_/, '');
  return LABELS.get(name) || LABELS.get(plain);
}

/** is an asset right in a place? 'yes', 'unsure' or 'no'. place: an area, such as 'wellington', or a country code */
export function suits(name, place) {
  const label = labelOf(name);
  return label ? fits(label, around(place)) : 'no';
}
function fits({ areas }, inside) {
  const hits = areas.filter(([a]) => inside.includes(a));
  return hits.some(([, sure]) => sure) ? 'yes' : hits.length ? 'unsure' : 'no';
}

/**
 * What a place has. Every need that applies there is in one of four lists, as { need, words, assets, from }:
 * ready (right there), unsure (may be right), borrowed (right only in the areas in `from`) and missing (nothing to show).
 */
export function standing(place) {
  const inside = around(place);
  const out = { ready: [], unsure: [], borrowed: [], missing: [] };
  for (const [need, [words, where, undrawn]] of Object.entries(NEEDS)) {
    if (!inside.includes(where)) continue;
    const all = [...LABELS.values()].filter(l => l.need === need);
    const good = is => all.filter(l => fits(l, inside) === is);
    const put = (list, assets, from = []) => out[list].push({ need, words, assets: assets.map(l => l.name), from });
    if (good('yes').length) put('ready', good('yes'));
    else if (good('unsure').length) put('unsure', good('unsure'));
    else if (!all.length || inside.includes(undrawn)) put('missing', []);
    else {
      // the nearest: shares the smallest area with this place
      const near = a => inside.length - inside.findIndex(i => around(a).includes(i));
      const real = all.flatMap(l => l.areas.map(([a]) => a)).filter(a => a !== 'nowhere');
      const best = Math.max(...real.map(near));
      const from = [...new Set(real.filter(a => near(a) === best))];
      put('borrowed', all.filter(l => l.areas.some(([a]) => from.includes(a))), from);
    }
  }
  return out;
}
