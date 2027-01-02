// Nothing painted or patched on the road lies over the tram rails or the slots beside them: whatever reaches over them is cut away there.
// It works on the finished shapes, so it holds for every marking, whoever draws it. Pure numbers, no renderer.

/** what lies on the road surface and has to stop at the rails */
export const PAINT = /^(white|yellow|aklpaint|bike|bus|repair|tar|wear|decal|service)(_|$)/;
const CELL = 2;
const SLIVER = 1e-6; // square metres

const cells = P => {
  const x = P.map(p => p[0]), z = P.map(p => p[1]), out = [];
  for (let i = Math.floor(Math.min(...x) / CELL); i <= Math.floor(Math.max(...x) / CELL); i++)
    for (let j = Math.floor(Math.min(...z) / CELL); j <= Math.floor(Math.max(...z) / CELL); j++) out.push(i + ',' + j);
  return out;
};
/** twice the area of a b c, seen from above */
const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const area = P => {
  let n = 0;
  for (let i = 2; i < P.length; i++) n += turn(P[0], P[i - 1], P[i]);
  return Math.abs(n) / 2;
};
/** the parts of polygon P to the left and to the right of the line a b. Points carry their other values along */
function split(P, a, b) {
  const L = [], R = [];
  P.forEach((p, i) => {
    const q = P[(i + 1) % P.length], d = turn(a, b, p), e = turn(a, b, q);
    if (d >= 0) L.push(p);
    if (d <= 0) R.push(p);
    if (d * e < 0) {
      const t = d / (d - e), m = p.map((v, k) => v + (q[k] - v) * t);
      L.push(m);
      R.push(m);
    }
  });
  return [L, R];
}
/** triangles of a mesh as seen from above: [[x, z], ...] with the corners anticlockwise */
function plan(m) {
  const out = [];
  for (let i = 0; i < m.i.length; i += 3) {
    const t = [0, 1, 2].map(k => [m.p[m.i[i + k] * 3], m.p[m.i[i + k] * 3 + 2]]), n = turn(...t);
    if (Math.abs(n) > SLIVER) out.push(n > 0 ? t : t.reverse());
  }
  return out;
}
/** looks up the slots near a shape */
export function slots(o) {
  const near = new Map();
  if (o.mesh.groove)
    for (const t of plan(o.mesh.groove)) for (const k of cells(t)) (near.get(k) || near.set(k, []).get(k)).push(t);
  return near;
}
/** the pieces of polygon P outside every slot, or nothing if it touches none */
function outside(P, near) {
  const over = new Set();
  for (const k of cells(P)) for (const t of near.get(k) || []) over.add(t);
  let keep = [P], hit = false;
  for (const t of over) {
    const next = [];
    for (const q of keep) {
      const free = [];
      let rest = q;
      for (let i = 0; i < 3 && rest.length > 2; i++) {
        const [l, r] = split(rest, t[i], t[(i + 1) % 3]);
        if (r.length > 2 && area(r) > SLIVER) free.push(r);
        rest = l;
      }
      if (rest.length > 2 && area(rest) > SLIVER) {
        hit = true;
        next.push(...free);
      } else next.push(q);
    }
    keep = next;
  }
  return hit ? keep : null;
}
/** how much of what lies on the road covers a slot, in square metres */
export function covered(o) {
  const near = slots(o);
  let sum = 0;
  for (const k in o.mesh) if (PAINT.test(k)) for (const t of plan(o.mesh[k])) {
    const left = outside(t, near);
    if (left) sum += area(t) - left.reduce((n, q) => n + area(q), 0);
  }
  return sum;
}
/** cuts the slots out of everything that lies on the road. o: what generate() made */
export function cutAtRails(o) {
  const near = slots(o);
  if (!near.size) return;
  for (const k in o.mesh) {
    if (!PAINT.test(k)) continue;
    const m = o.mesh[k], order = [];
    const point = v => [m.p[v * 3], m.p[v * 3 + 2], m.p[v * 3 + 1], ...m.n.slice(v * 3, v * 3 + 3), ...m.c.slice(v * 3, v * 3 + 3), ...m.uv.slice(v * 2, v * 2 + 2)];
    for (let i = 0; i < m.i.length; i += 3) {
      const t = m.i.slice(i, i + 3);
      const flat = t.map(v => [m.p[v * 3], m.p[v * 3 + 2]]);
      const left = cells(flat).some(c => near.has(c)) && outside(t.map(point), near);
      if (!left) {
        order.push(...t);
        continue;
      }
      for (const q of left) {
        const first = m.p.length / 3;
        for (const [x, z, y, ...r] of q) {
          m.p.push(x, y, z);
          m.n.push(...r.slice(0, 3));
          m.c.push(...r.slice(3, 6));
          m.uv.push(...r.slice(6));
        }
        for (let j = 2; j < q.length; j++) order.push(first, first + j - 1, first + j);
      }
    }
    m.i = order;
  }
}
