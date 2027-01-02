// What each place has ready, borrows from elsewhere and lacks: `node tools/suits.mjs wellington`, or several. A place is an area
// in js/suits/areas.js or a country code, such as fr. With none it prints New York, Auckland and Wellington.
// Add a kind of area (js/suits/kinds.js) to see only what that needs: `node tools/suits.mjs auckland suburb`.
import { AREAS, KINDS, LABELS, standing } from '../js/suits.js';

const words = process.argv.slice(2);
const kind = words.find(w => KINDS[w]);
const places = words.filter(w => !KINDS[w]);
const notes = q => q.assets.map(a => LABELS.get(a).note).filter(Boolean).map(n => ` (${n})`)[0] || '';
for (const place of places.length ? places : ['nyc', 'auckland', 'wellington']) {
  const s = standing(place, kind);
  const show = (title, list, more) => list.length && console.log(`${title}, ${list.length}:\n${list.map(q => '  ' + q.words + more(q)).join('\n')}`);
  console.log(`\n${(AREAS[place]?.name || place).toUpperCase()}${kind ? ': ' + KINDS[kind].name : ''}`);
  show('Ready', s.ready, () => '');
  show('Probably right, not confirmed', s.unsure, notes);
  show('Borrowed', s.borrowed, q => ', from ' + q.from.map(a => AREAS[a].name).join(' or '));
  show('Missing', s.missing, () => '');
}
