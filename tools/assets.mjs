// Finds every asset the app has, by the names js/suits.js uses. Models are really built, so a new one is found without being listed.
import { CITY } from '../js/places/auckland-city.js';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { SHEDS } from '../js/places/auckland-sheds.js';

const root = new URL('..', import.meta.url);
registerHooks({
  resolve: (name, from, next) =>
    name === 'three' ? { url: new URL('vendor/three.module.js', root).href, shortCircuit: true } : next(name, from),
});
const load = f => import(new URL('js/' + f, root));
const text = f => readFileSync(new URL(f, root), 'utf8');

/** every asset: a Map from its name to where it was found */
export async function assets() {
  const found = new Map();
  const add = (names, from, kind = '') => {
    for (const n of names) if (!found.has(kind + n)) found.set(kind + n, from);
  };
  const [{ makeProps }, { aklProps }, { railProps }, { MATTER }, { SETS }, M, { building }, { AKL_PATTERNS }, { generate }, { truckProps }, { yardProps }] = await Promise.all(
    ['geoms.js', 'places/auckland-props.js', 'tram.js', 'matter.js', 'signs.js', 'model.js', 'buildings.js', 'places/auckland.js', 'generate.js', 'trucks.js', 'yard-props.js'].map(load),
  );
  const props = makeProps();
  add(Object.keys(props), 'js/geoms.js');
  railProps(props);
  add(Object.keys(props), 'js/tram.js');
  aklProps(props);
  add(Object.keys(props), 'js/places/auckland-props.js');
  truckProps(props);
  yardProps(props);
  add(Object.getOwnPropertyNames(props), 'js/trucks.js or js/yard-props.js'); // those made when asked are not among the keys
  add(Object.keys(JSON.parse(text('assets/cars.json')).cars), 'assets/cars.json');
  add(Object.keys(JSON.parse(text('assets/buses.json')).cars), 'assets/buses.json');
  add(JSON.parse(text('assets/trees.json')).map(t => t.n), 'assets/trees.json');
  add(Object.keys(MATTER), 'js/matter.js', 'surface:');
  for (const f of ['js/materials.js', 'js/places/auckland-props.js']) add([...text(f).matchAll(/\bG\('(\w+)'/g)].map(m => m[1]), f, 'surface:');
  add([...text('js/around/harbour.js').matchAll(/sheet\(o, '(\w+)'/g)].map(m => m[1]), 'js/around/harbour.js', 'surface:');
  add([...text('js/plates.js').matchAll(/plates_(\w+)/g)].map(m => m[1]), 'js/plates.js', 'plates:');
  add(Object.keys(M.TYPES), 'TYPES in js/model.js', 'strip:');
  add(building.kinds, 'K in js/buildings.js', 'building:');
  add(Object.keys(CITY).map(k => 'akl' + k), 'CITY in js/places/auckland-city.js', 'building:');
  add(Object.keys(AKL_PATTERNS), 'AKL_PATTERNS in js/places/auckland.js', 'building:');
  add(Object.keys(SHEDS).map(k => 'shed' + k), 'SHEDS in js/places/auckland-sheds.js', 'building:');
  for (const k in SETS) add(Object.keys(SETS[k]).map(kind => `${k}.${kind}`), 'SETS in js/signs.js', 'signs:');
  // and whatever else the two sample streets put down
  for (const name of ['', 'dominion'])
    for (const active of ['before', 'after']) {
      const o = generate(M.resolve({ ...M.sample(name), active }));
      add(Object.keys(o.inst), 'js/generate.js');
      add(Object.keys(o.mesh).filter(k => !k.startsWith('signs_')), 'js/generate.js', 'surface:');
    }
  return found;
}
