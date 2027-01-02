// Side roads that the map draws as more than one line: two carriageways that are one road with a median, and the slip lanes beside them.
// No DOM, no network, no renderer.
const WIDE = 34; // no junction is longer than this along the street
const LANE = 3.1;
const r1 = v => Math.round(v * 10) / 10;
export const SLIP = 4.6; // how wide a slip lane is
/** is this way a slip lane: one lane, one way, off a main road or its side road, and not a ramp up to a motorway? */
export const isSlip = (t, oneway, lanes) =>
  /^(primary|secondary|tertiary|trunk)_link$/.test(t.highway) && !!oneway(t) && Math.max(...lanes(t)) === 1 && !(t.bridge && t.bridge !== 'no');
const link = a => /_link$/.test(a.way.highway);

/**
 * arms: where roads leave one side of the street, [{ s, k, cw, name, rank, way, out }]. way: the map's tags. out: 1 if it is drawn leading away.
 * Returns the same list with each pair of carriageways made one arm, and without slip lanes that belong to a road already there. An arm made
 * from a pair has parts: [{ o, n, to, turns }], o metres along from its middle, n lanes, to: 1 towards the street, turns: what the map says of them.
 */
export function joinArms(arms, { oneway, lanes }) {
  const main = arms.filter(a => !link(a)),
    used = new Set(),
    out = [];
  const way = a => oneway(a.way) * a.out; // 1: traffic leaves the street by it, -1: comes in
  for (const a of main.sort((p, q) => p.s - q.s)) {
    if (used.has(a)) continue;
    used.add(a);
    const b = way(a) && a.name && main.find(q => !used.has(q) && q.name === a.name && way(q) === -way(a) && q.s - a.s < WIDE - LANE * 2);
    if (!b) {
      out.push(a);
      continue;
    }
    used.add(b);
    const n = q => Math.max(...lanes(q.way)),
      lo = Math.min(a.s - (n(a) * LANE) / 2, b.s - (n(b) * LANE) / 2),
      hi = Math.max(a.s + (n(a) * LANE) / 2, b.s + (n(b) * LANE) / 2);
    if (hi - lo > WIDE) {
      out.push(a, b);
      continue;
    }
    const s = (lo + hi) / 2;
    out.push({
      ...a,
      s,
      k: (a.k + b.k) / 2,
      cw: r1(hi - lo),
      parts: [a, b].map(q => ({ o: r1(q.s - s), n: n(q), to: way(q) < 0 ? 1 : 0, turns: q.way['turn:lanes'] || '' })),
    });
  }
  // a slip lane is part of the junction it serves, if that is there; on its own it is a road like any other
  for (const a of arms.filter(link)) if (!out.some(q => Math.abs(q.s - a.s) < 45 && q.rank >= 3)) out.push(a);
  return out;
}
