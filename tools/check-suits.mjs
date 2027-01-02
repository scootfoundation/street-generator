// Every asset says which places it is right for (js/suits.js), and every label belongs to something that exists.
import { assets } from './assets.mjs';
import { AREAS, FILES, LABELS, NEEDS, around, labelOf, standing } from '../js/suits.js';

const bad = [];
const found = await assets();
for (const [name, from] of found)
  if (!labelOf(name)) bad.push(`"${name}" (${from}) has no label. Add one line to the file it suits in js/suits/, as js/suits.js explains`);

const used = new Set([...found.keys()].map(n => labelOf(n)?.name));
for (const { name, areas, need } of LABELS.values()) {
  for (const [a] of areas) if (!AREAS[a]) bad.push(`"${name}" names an area that is not in js/suits/areas.js: ${a}`);
  if (need && !NEEDS[need]) bad.push(`"${name}" meets a need that is not in js/suits/needs.js: ${need}`);
  if (!used.has(name) && !name.startsWith('mark:')) bad.push(`the label "${name}" belongs to nothing. Was it renamed or removed?`);
}
if (Object.values(FILES).reduce((n, f) => n + Object.keys(f).length, 0) !== LABELS.size) bad.push('something is labelled in two files');
for (const [need, [, ...where]] of Object.entries(NEEDS))
  for (const a of where) if (!AREAS[a]) bad.push(`the need "${need}" names an unknown area: ${a}`);

// each need that applies somewhere is counted once there
for (const place of [...Object.keys(AREAS), 'fr', 'br']) {
  const n = Object.values(standing(place)).flat().length;
  const due = Object.values(NEEDS).filter(([, where]) => around(place).includes(where)).length;
  if (n !== due) bad.push(`${place} reports ${n} needs out of ${due}`);
}
console.log(bad.length ? bad.join('\n') : `${found.size} assets, ${LABELS.size} labels: every asset has one`);
if (bad.length) process.exit(1);
