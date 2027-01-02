// The colours Auckland's shop signs are painted in, after some years of sun. Designs name the colour the sign writer chose; a strong red or
// yellow never stays that pure on a wall, and a row of them that had shouted over the whole street. Road signs keep theirs: they are made to.

const KEEP = { red: 0.72, other: 0.86 }; // how much of its strength a colour keeps. red: from crimson round to yellow
const PURE = 0.35; // colours weaker than this are paint already

const fade = hex => {
  const h = hex.length < 6 ? [...hex.slice(1)].map(x => x + x).join('') : hex.slice(1, 7);
  const v = h.match(/../g).map(x => parseInt(x, 16) / 255);
  const top = Math.max(...v);
  const low = Math.min(...v);
  const strong = Math.min(1, Math.max(0, ((top - low) / (top || 1) - PURE) / 0.4)) * Math.min(1, (top - low) / 0.4);
  const keep = 1 - strong * (1 - (v[0] === top && v[2] <= v[1] + 0.12 ? KEEP.red : KEEP.other));
  const grey = v[0] * 0.3 + v[1] * 0.55 + v[2] * 0.15;
  return '#' + v.map(x => Math.round((grey + (x - grey) * keep) * 255).toString(16).padStart(2, '0')).join('');
};

/** the colours p of one design, as they look on the street. kind: the kind of board it is on */
export const painted = (p, place, kind) => (place === 'akl' && kind !== 'street' ? p.map(c => (/^#/.test(c) ? fade(c) : c)) : p);
