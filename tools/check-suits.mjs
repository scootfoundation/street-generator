// Every asset says which places it is right for (js/suits.js), and every label belongs to something that exists.
import { assets } from './assets.mjs';
import { generate } from '../js/generate.js';
import { resolve, sample } from '../js/model.js';
import { OBJECTS } from '../js/objects.js';
import { AREAS, FILES, KINDS, LABELS, NEEDS, around, labelOf, standing } from '../js/suits.js';

const bad = [];
const found = await assets();
for (const [name, from] of found)
  if (!labelOf(name)) bad.push(`"${name}" (${from}) has no label. Add one line to the file it suits in js/suits/, as js/suits.js explains`);

const used = new Set([...found.keys()].map(n => labelOf(n)?.name));
for (const { name, areas, kinds, need } of LABELS.values()) {
  for (const [a] of areas) if (!AREAS[a]) bad.push(`"${name}" names an area that is not in js/suits/areas.js: ${a}`);
  for (const k of kinds) if (!KINDS[k]) bad.push(`"${name}" names a kind of area that is not in js/suits/kinds.js: ${k}`);
  if (need && !NEEDS[need]) bad.push(`"${name}" meets a need that is not in js/suits/needs.js: ${need}`);
  if (!used.has(name) && !name.startsWith('mark:')) bad.push(`the label "${name}" belongs to nothing. Was it renamed or removed?`);
}
// every model also says how it is drawn
const models = [...LABELS.keys()].filter(k => !k.includes(':'));
for (const k of models) if (!OBJECTS[k]) bad.push(`"${k}" has no line in js/objects.js, which says how it is drawn`);
for (const k in OBJECTS) if (!models.includes(k)) bad.push(`js/objects.js has a line for "${k}", which is no model`);
if (Object.values(FILES).reduce((n, f) => n + Object.keys(f).length, 0) !== LABELS.size) bad.push('something is labelled in two files');
for (const [need, [, ...where]] of Object.entries(NEEDS))
  for (const a of where.join(' ').split(' '))
    if (a[0] === '@' ? !KINDS[a.slice(1)] : !AREAS[a]) bad.push(`the need "${need}" names an unknown area: ${a}`);

// each need that applies somewhere is counted once there
for (const place of [...Object.keys(AREAS), 'fr', 'br']) {
  const n = Object.values(standing(place)).flat().length;
  const due = Object.values(NEEDS).filter(([, where]) => around(place).includes(where.split(' ')[0])).length;
  if (n !== due) bad.push(`${place} reports ${n} needs out of ${due}`);
}
// Auckland's beds once grew New York's flowers
for (const [name, place] of [['dominion', 'auckland'], ['first', 'nyc']]) {
  const st = sample(name);
  st.active = 'after';
  const grown = Object.keys(generate(resolve(st)).inst).filter(k => k.startsWith('plant_'));
  if (!grown.length) bad.push(`nothing is planted in ${name}`);
  for (const k of grown) if ((place === 'auckland') !== (labelOf(k).areas[0][0] === 'nz')) bad.push(`${k} grows in a street bed in ${name}`);
}
console.log(bad.length ? bad.join('\n') : `${found.size} assets, ${LABELS.size} labels: every asset has one`);
if (bad.length) process.exit(1);
