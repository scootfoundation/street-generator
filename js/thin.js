// Lighter versions of a shape for the live view. Only the list of triangles changes: points that share a small cell are
// welded to one of them, so colours, texture coordinates and walking poses still belong to the same points.
import * as T from 'three';
const made = new WeakMap(), tris = g => (g.index ? g.index.count : g.attributes.position.count) / 3;

/** triangles left after welding points closer than `cell` metres; points of another colour, or facing another way, stay apart */
export function thinIndex(g, cell) {
  const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, U = !C && g.attributes.uv, n = P.count, to = new Uint32Array(n), seen = new Map(), flat = N && N.getX(0) === N.getY(0) && N.getY(0) === N.getZ(0); // people keep their normals in a texture
  for (let i = 0; i < n; i++) {
    let k = Math.round(P.getX(i) / cell) + ',' + Math.round(P.getY(i) / cell) + ',' + Math.round(P.getZ(i) / cell);
    if (C) k += '|' + (C.getX(i) * 9 | 0) + ',' + (C.getY(i) * 9 | 0) + ',' + (C.getZ(i) * 9 | 0); if (U) k += '|' + (U.getX(i) * 7 | 0) + ',' + (U.getY(i) * 7 | 0);
    if (N && !flat) { const x = N.getX(i), y = N.getY(i), z = N.getZ(i), a = Math.abs(x), b = Math.abs(y), c = Math.abs(z); k += a > b && a > c ? x > 0 ? 'a' : 'b' : b > c ? y > 0 ? 'c' : 'd' : z > 0 ? 'e' : 'f' }
    const s = seen.get(k); if (s === undefined) seen.set(k, to[i] = i); else to[i] = s;
  }
  const ix = g.index, m = ix ? ix.count : n, out = [], had = new Set(); for (let i = 0; i < m; i += 3) { const [a, b, c] = [0, 1, 2].map(j => to[ix ? ix.getX(i + j) : i + j]); if (a === b || b === c || a === c) continue; const k = a < b && a < c ? a + ',' + b + ',' + c : b < c ? b + ',' + c + ',' + a : c + ',' + a + ',' + b; if (!had.has(k)) had.add(k), out.push(a, b, c) }
  return out;
}
const share = (g, ix) => { const q = new T.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(g.attributes.position.count > 65535 ? new T.Uint32BufferAttribute(ix, 1) : new T.Uint16BufferAttribute(ix, 1)); return q };
const keep = (g, k, f) => { let m = made.get(g); if (!m) made.set(g, m = {}); return m[k] ||= f() };

/** a shape for the far distance */
export const thin = (g, cell) => keep(g, 'thin' + cell, () => tris(g) < 60 ? g : share(g, thinIndex(g, cell)));

/** the same shape, with a lighter one behind it in the list that only the shadow pass draws */
export const shadowed = (g, cell) => keep(g, 'shade' + cell, () => { const full = g.index ? [...g.index.array] : [...Array(g.attributes.position.count).keys()], light = thinIndex(g, cell); if (light.length > full.length * .7) return g; const q = share(g, full.concat(light)); q.setDrawRange(0, full.length); q.userData.light = [full.length, light.length]; return q });
/** call for a copy of a shape before shadowed(): the copy takes the original's list of triangles, which is slow to work out */
export const copied = (copy, g, cell) => {
  const s = shadowed(g, cell);
  if (s === g) return keep(copy, 'shade' + cell, () => copy);
  return keep(copy, 'shade' + cell, () => {
    const q = new T.BufferGeometry();
    for (const k in copy.attributes) q.setAttribute(k, copy.attributes[k]);
    q.setIndex(s.index.clone());
    q.setDrawRange(s.drawRange.start, s.drawRange.count);
    q.userData.light = s.userData.light;
    return q;
  });
};
/** round the shadow pass: draw the lighter shape, and only the copies near enough to throw a shadow into view (they come first) */
export const before = (r, o, c, s, g) => { const l = g.userData.light; if (l) g.setDrawRange(...l); if (o.casting !== undefined) { o.all = o.count; o.count = o.casting } };
export const after = (r, o, c, s, g) => { const l = g.userData.light; if (l) g.setDrawRange(0, l[0]); if (o.casting !== undefined) o.count = o.all };
export { tris };

/** a leafy crown with fewer, larger leaf cards (four points each) */
export const sparser = (g, part, grow) => keep(g, 'sparse', () => { const P = g.attributes.position.array, ix = g.index.array, p = new Float32Array(P), out = []; for (let i = 0, n = 0; i < ix.length; i += 6, n++) { if (n * .618034 % 1 > part) continue; const v = ix[i] - ix[i] % 4; for (let m = 0; m < 3; m++) { let c = 0; for (let j = 0; j < 4; j++) c += P[(v + j) * 3 + m] / 4; for (let j = 0; j < 4; j++) p[(v + j) * 3 + m] = c + (P[(v + j) * 3 + m] - c) * grow } for (let j = 0; j < 6; j++) out.push(ix[i + j]) } const q = share(g, out); q.setAttribute('position', new T.BufferAttribute(p, 3)); return q });
