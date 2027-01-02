// Which shop signs give off light after dark. No renderer in here.
// In New York every sign does. In Auckland it is the boxes hanging under the verandahs, which light the footpath; the boards along
// the verandah's edge are painted, and show by street light and what spills out of the shops. A few places that open late have
// a board with tubes or a lit face.
import { SETS } from './signs.js';
import { EATS } from './eats.js';
import { TRADES, tradeOf } from './shops.js';
import { hash } from './noise.js';

const PLACES = EATS.map(t => t[0]);

/** how strongly a sign glows after dark: 0 is painted, 1 is a sign with light behind it. b: one entry of o.boards (signs.js) */
export function signLight(b) {
  if (b.place === 'retail') return hash(b.x, b.z) < 0.7 ? 1 : 0; // most big stores light theirs
  if (b.place !== 'akl') return 1;
  if (b.hung) return 2; // a light box close overhead
  if (SETS.akl[b.kind]?.[b.i]?.[0] === 'glow') return 1; // neon
  const eats = b.kind === 'long' && PLACES.includes(TRADES[tradeOf('akl', 'long', b.i)]?.[0]);
  return hash(b.x * 1.7, b.z * 2.3) < (eats || b.kind === 'tall' ? 0.4 : 0) ? 1 : 0;
}
