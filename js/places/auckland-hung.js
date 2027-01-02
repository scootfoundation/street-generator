// The sign a shop hangs under its verandah says what its front board says, set for a shorter shape. No renderer in here.

/** one or two things out of a list such as PIES · SOURDOUGH · CUSTARD SQUARES, which is all a small sign has room for */
const brief = (s = '') => s.split(/\s+·\s+/).slice(0, s.length > 34 ? 1 : 2).join('  ·  ');

/** a front board's design, [layout, texts, fonts, colours, age, extras], as a hanging sign. i: which board it is */
export function asHanging([look, t, k, p, age, x = {}], i) {
  const same = { same: i };
  if (look === 'stack') return ['stack', t.slice(0, 3), k, p, age, { at: 0.5, ...same }];
  if (look === 'mark') return ['mark', [t[0], brief(t[1])], k, p, age, { i: x.i, sp: x.sp, ...same }];
  if (look === 'wood' || look === 'brushed' || look === 'glow') return [look, [t[0], brief(t[1])], k, p, age, { ...x, ...same }];
  if (look === 'busy') return ['plain', [t[0], brief(t[1])], k, [p[0], p[1], p[2] === p[0] ? p[1] : p[2]], age, { f: 0.46, ...same }];
  // the left half of a board in two colours, with the second language small underneath
  if (look === 'halves') return ['plain', [t[0], t[1]], k, [p[0], p[1], p[1]], age, { f: 0.5, ...same }];
  return ['plain', [t[0], brief(t[1])], k, p, age, { f: 0.48, edge: x.edge, sp: x.sp, ...same }];
}
