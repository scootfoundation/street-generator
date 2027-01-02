// Names on industrial buildings and at their gates, all invented. In the form of js/signs.js: [layout, texts, fonts, colours, years out in the weather, extras].
const NAMES = [
  ['TWIN FORK PALLETS', 'NEW & RECONDITIONED', '#f2f2ee', '#1d5a3c'],
  ['HALYARD STEEL', 'SECTIONS  ·  PLATE  ·  PIPE', '#20313f', '#f1f1ec'],
  ['LONGACRE FREIGHT', 'DEPOT', '#f3f1ea', '#1f4a78'],
  ['DOVETAIL & SON JOINERY', 'KITCHENS  ·  DOORS  ·  STAIRS', '#3a3d3f', '#e9c26a'],
  ['TIDEWATER COLDSTORE', 'RECEIVING DOCKS 1 TO 8', '#f4f5f4', '#0e5f86'],
  ['CLEARWELL GLASS', 'TRADE COUNTER', '#dfe9ec', '#1e4653'],
  ['IRONSIDE & PIKE HYDRAULICS', 'REPAIRS  ·  HOSES  ·  PUMPS', '#c8342a', '#f6f4ee'],
  ['PRINTWORKS 9', 'LARGE FORMAT', '#1b1c1e', '#f4f4f0'],
  ['FOLDWELL PACKAGING', 'CARTONS  ·  FILM  ·  TAPE', '#f5f4f0', '#a5342a'],
  ['WEST & SONS AUTOBODY', 'PANEL  ·  PAINT', '#22406b', '#f3f3ee'],
  ['SCORIA & CLAY CIVIL', 'PLANT YARD', '#e2a32a', '#1f1f1e'],
  ['SPLITBEAM TIMBER', 'FRAMING  ·  FENCING  ·  DECKING', '#2f4a35', '#f1ead4'],
];
const words = (n, t) => [n, t];
export const TRADES = {
  long: NAMES.map(([n, t, a, b], i) => ['plain', words(n, t), ['caps', 'caps'], [a, b, b], 0.15 + (i % 4) * 0.12, { f: 0.52, sp: 0.04 }]),
  tall: NAMES.map(([n, , a, b], i) => ['side', [n], ['caps'], [a, b, b], 0.1 + (i % 3) * 0.15]),
};
