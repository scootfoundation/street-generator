// Shared streets, such as Fort Street and O'Connell Street in Auckland: cars and people on one level, paved from wall to wall.
// The path cars take is a strip of its own, slane. It is built as road between kerbs, like any lane; then stone is laid over it level with
// the footpaths, so that only the top of the kerb shows, as a band of stone. It ramps down to road level before a junction. No renderer in here.

export const SHARED_TYPES = {
  slane: { name: 'Shared space, no kerbs', w: 3.5, min: 2.8, h: 0, c: '#a9a59c', dir: 1 },
};
export const SHARED_SURF = { slane: 'asphalt' };
/** what is laid on top. In the city centre layStone() makes it granite */
const STONE = 'plaza';
const UP = 0.149; // the kerb beside it is at 0.15
const LOW = 0.012; // just over the paint of a side street
const RAMP = 1.5;
const STEP = 0.5;

/** does the map say this street is shared and paved? t: the tags of the way */
export const isShared = t =>
  t.highway === 'living_street' && /^(paving_stones|sett|bricks?|cobblestone)/.test(t.surface || '');

/** today's strips for the cars of a shared street: nobody parks there, and two directions squeeze past each other */
export function sharedLanes(strips) {
  const l = strips.filter(q => /^(lane|bus)$/.test(q.t));
  const one = l.every(q => q.d === l[0].d);
  const out = (one ? l.slice(0, 1) : [l[0], l.at(-1)]).map(q => ({ t: 'slane', w: one ? 3.5 : 2.8, d: q.d }));
  return Object.assign(out, { unsaid: false });
}

/** the stretches where the stone lies, as [from, to] along the street */
export function sharedRuns(R) {
  if (!R.secs.some(q => q.strips.some(t => t.t === 'slane'))) return [];
  const runs = [];
  const on = s =>
    R.layout(s).some(q => q.t === 'slane' && q.w > 1) &&
    !R.cross.some(c => Math.abs(s - c.s) < c.hw + (c.minor ? 1.8 : 5.6));
  const end = R.L + R.ext[1];
  for (let s = -R.ext[0], open = null; s <= end + STEP; s += STEP) {
    if (s <= end && on(s)) open ??= s;
    else if (open !== null) {
      if (s - STEP - open > 2 * RAMP + 1) runs.push([open, s - STEP]);
      open = null;
    }
  }
  return runs;
}
const height = (runs, s) => {
  const r = runs.find(q => s > q[0] && s < q[1]);
  return r ? UP * Math.min(1, (s - r[0]) / RAMP, (r[1] - s) / RAMP) : 0;
};
/** from kerb to kerb at s */
const between = (R, s) => {
  const l = R.layout(s).filter(q => q.w > 0.02);
  const a = l.findIndex(q => !q.h);
  const b = l.findLastIndex(q => !q.h);
  return a < 0 ? [0, 0] : [l[a].x0, l[b].x1];
};

/** lays the stone, and sets R.rise(x, z): how far above the road wheels and feet are there */
export function shareStreet({ R, o, path }) {
  const runs = sharedRuns(R);
  R.rise = null;
  if (!runs.length) return;
  const lay = (rows, xs, y) => {
    const m = o.m(STONE);
    const n = m.p.length / 3;
    rows.forEach((s, i) => {
      for (const x of xs(s)) {
        const p = path.pos(s, x);
        m.p.push(p[0], y(i), p[1]);
        m.n.push(0, 1, 0);
        m.uv.push(x, s);
        m.c.push(1, 1, 1);
      }
      const k = n + i * 2;
      if (i) m.i.push(k - 2, k - 1, k + 1, k - 2, k + 1, k);
    });
  };
  for (const [a, b] of runs) {
    const rows = [a, a + RAMP];
    for (let s = Math.ceil(a + RAMP + 0.5); s < b - RAMP - 0.5; s += 2) rows.push(s);
    rows.push(b - RAMP, b);
    const last = rows.length - 1;
    lay(
      rows,
      s => between(R, s),
      i => (i && i < last ? UP : LOW),
    );
  }
  // over a small side street the stone carries on at road level, and the footpaths hide it where it runs under them
  runs.forEach(([a], i) => {
    const b = runs[i - 1]?.[1];
    if (i && R.cross.some(c => c.minor && c.s > b && c.s < a) && a - b < 20)
      lay(
        [b, (a + b) / 2, a],
        () => [-R.bl, R.bl],
        () => LOW,
      );
  });
  const known = new Map();
  R.rise = (x, z) => {
    const i = Math.round(x * 4);
    const j = Math.round(z * 4);
    const k = i * 65536 + j;
    let v = known.get(k);
    if (v === undefined) {
      const q = R.path.nearest(i / 4, j / 4);
      const f = R.path.at(q.s);
      q.s += (i / 4 - f.x) * f.tx + (j / 4 - f.z) * f.tz; // nearest() stops at the ends of the line
      const h = height(runs, q.s);
      const [a, b] = h ? between(R, q.s) : [0, 0];
      known.set(k, (v = q.x > a && q.x < b ? h : 0));
    }
    return v;
  };
}
/** the ground that wheels and feet are on: G (or none, where it is flat), and the stone over the road */
export function paved(G, rise) {
  if (!rise) return G;
  return { ...G, H: (x, z) => (G ? G.H(x, z) : 0) + rise(x, z), grad: (x, z) => (G ? G.grad(x, z) : [0, 0]) };
}
