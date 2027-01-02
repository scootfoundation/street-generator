// The boards on big stores, malls and rows of shops beside a car park: one name each, in plain colours, as the real ones are mostly
// white or dark panels with a name in the middle. Written as in js/signs.js. The shops are invented.
// Words keep to letters the fonts already have. With new ones, cut the fonts again: tools/sign-fonts.py.
// What each sells is in SELLS below, by the same order.

const WHITE = '#eeece5';
const INK = '#25292c';

/** [name, line under it, font, board, lettering, second colour, what it sells (a trade in js/shops.js), which kind of shop: big | food | small, or a suburb's own: dairy | local] */
const NAMES = [
  ['GARDEN & LARDER', 'SUPERMARKET', 'tight', '#2f5a41', '#f0eee4', '#d8c98a', 'market', 'food'],
  ['GOOD HARVEST', 'FOOD MARKET', 'caps', WHITE, '#3a5f3c', '#3a5f3c', 'market', 'food'],
  ['THE BIG PANTRY', 'OPEN 7 DAYS', 'tight', '#7a332b', '#f1ece0', '#f1ece0', 'market', 'food'],
  ['PLANK & NAIL', 'HARDWARE', 'tight', '#2c4a5e', '#f0eee6', '#c9d3d6', 'hardware', 'big'],
  ['LOFT & LINEN', 'HOME', 'thin', WHITE, INK, INK, 'clothes', 'big'],
  ['RIDGELINE', 'OUTDOOR', 'caps', '#3b4a40', '#e9e6da', '#e9e6da', 'clothes', 'big'],
  ['CARPET & CO', 'FLOORS', 'caps', '#5b4a3c', '#efe9dc', '#efe9dc', 'hardware', 'big'],
  ['LAMP & SOFA', 'FURNITURE', 'thin', '#3a3e42', '#efece3', '#c9b58c', 'clothes', 'big'],
  ['FETCH & FEATHER', 'PETS', 'soft', WHITE, '#2f6468', '#2f6468', 'dairy', 'big'],
  ['OUTER LANE', 'SPORT', 'tight', INK, '#eeece5', '#b9bfc2', 'bikes', 'big'],
  ['SWITCHBOARD', 'HOME ELECTRICAL', 'caps', WHITE, '#31506e', '#31506e', 'records', 'big'],
  ['PAPER TRAIL', 'STATIONERY & GIFTS', 'thin', '#31506e', '#eeece5', '#eeece5', 'books', 'big'],
  ['WELL STREET PHARMACY', '', 'soft', WHITE, '#2f6a50', '#2f6a50', 'pharmacy', 'small'],
  ['CORNER CRUST', 'BAKERY', 'fat', '#e5d9c0', '#57331f', '#57331f', 'bakery', 'small'],
  ['SUNDAY SUSHI', '', 'soft', INK, '#eeece5', '#eeece5', 'noodle', 'small'],
  ['CLIP & COMB', 'BARBER', 'caps', WHITE, INK, '#7a332b', 'barber', 'small'],
  ['SUDS', 'LAUNDROMAT', 'soft', '#c8d6da', '#2b5468', '#2b5468', 'laundry', 'small'],
  ['THE SPICE TIN', 'INDIAN KITCHEN', 'fat', '#6a3b2a', '#f0dfb6', '#f0dfb6', 'food', 'small'],
  ['CLEAR SIGHT', 'OPTICIANS', 'thin', WHITE, '#3b4a60', '#3b4a60', 'pharmacy', 'small'],
  ['HARBOUR REALTY', '', 'caps', '#2c4a5e', '#eeece5', '#eeece5', 'office', 'small'],
  ['DOUBLE SHOT', 'COFFEE', 'caps', '#3a3330', '#e9dfcb', '#e9dfcb', 'cafe', 'small'],
  ['NAIL PARLOUR', '', 'thin', '#e6d6d4', '#5e3742', '#5e3742', 'barber', 'small'],
  ['THE BOTTLE RACK', 'LIQUOR', 'tight', '#3f2a33', '#eadfc6', '#eadfc6', 'bar', 'small'],
  ['CHIP SHOP', 'FISH & CHIPS', 'fat', WHITE, '#2c5878', '#2c5878', 'food', 'small'],
  ['NOODLE ROOM', '', 'caps', '#7a332b', '#f0e6cf', '#f0e6cf', 'noodle', 'small'],
  ['TOY CHEST', 'GAMES & GIFTS', 'soft', WHITE, '#7a5a24', '#7a5a24', 'books', 'small'],
  ['HILLTOP SUPERETTE', 'DAIRY', 'soft', WHITE, '#31506e', '#7a332b', 'dairy', 'dairy'],
  ['STAR DAIRY', 'MILK  ·  BREAD  ·  PAPERS', 'soft', '#2c4a5e', '#f0eee6', '#d8c98a', 'dairy', 'dairy'],
  ['FOOD BASKET', 'SUPERETTE', 'caps', WHITE, '#3a5f3c', '#3a5f3c', 'dairy', 'dairy'],
  ['GOLDEN FRY', 'TAKEAWAYS', 'soft', '#e5d9c0', '#7a332b', '#7a332b', 'food', 'local'],
  ['HOT BREAD SHOP', 'PIES  ·  ROLLS  ·  CAKES', 'soft', WHITE, '#57331f', '#57331f', 'bakery', 'local'],
  ['THE BLOCK BUTCHERY', 'MEAT & SEAFOOD', 'tight', '#7a332b', '#f1ece0', '#f1ece0', 'market', 'local'],
  ['HAIR BY DESIGN', '', 'thin', '#3a3e42', '#efece3', '#efece3', 'barber', 'local'],
  ['FRESH & LOCAL', 'FRUIT & VEGE', 'soft', '#2f5a41', '#f0eee4', '#d8c98a', 'market', 'local'],
];
/** the names of whole centres, for the entrances of malls and the tall signs at the road */
const CENTRES = [
  ['KAURI CROSS', 'SHOPPING CENTRE', 'caps', '#34454b', '#eeece5', '#b9c4c4'],
  ['HARBOUR SQUARE', 'SHOPPING CENTRE', 'thin', WHITE, '#2e4653', '#2e4653'],
  ['THE ORCHARD', 'SHOPS & FOOD', 'thin', '#4a5440', '#eeece0', '#d8cfa8'],
  ['TWIN PEAKS', 'SHOPPING CENTRE', 'caps', '#4b4540', '#eee9dd', '#c9b58c'],
];
const board = ([name, line, font, back, ink, second]) => ['plain', line ? [name, line] : [name], [font, 'caps'], [back, ink, second], 0.06, { f: line ? 0.5 : 0.46, sp: font === 'fat' ? 0 : 0.05 }];

export const RETAIL = { long: [...NAMES, ...CENTRES].map(board) };
/** by design number: what it sells and the size of shop it belongs to */
export const SELLS = NAMES.map(n => ({ trade: n[6], size: n[7] }));
export const isCentre = i => i >= NAMES.length;
/** the designs for one size of shop: big, food, small or centre */
export const designs = size => (size === 'centre' ? CENTRES.map((_, i) => NAMES.length + i) : SELLS.flatMap((s, i) => (s.size === size ? [i] : [])));
