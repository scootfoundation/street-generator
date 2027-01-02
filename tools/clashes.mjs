// Things that pass through each other: poles and standing people against the solid parts of buildings, verandahs and stops.
// clashes(R, o) returns { 'what': how many }. Solid parts are unit cubes ('box') or triangles in the wall and trim meshes.
const UPRIGHT = { lamp: [[0, 0], 7.5], signal: [[0, 0], 7.3], signalnz: [[0, 0], 5.8], signalnz0: [[0, 0], 5], lampnz: [[0, 0], 9], signpost: [[0, 0], 2.9], powerpole: [[0, 0], 9.2], post: [[0, 0], 2.2] }, SOLID = /^(plaster|brick\w*|weather|precast|conc|iron|trim)$/;
/** does the line a to b pass through the unit cube (x and z from -.5 to .5, y from 0 to 1) placed by matrix m? */
function through(m, i, a, b) {
  const [ax, ay, az] = [m[i], m[i + 1], m[i + 2]], [bx, by, bz] = [m[i + 4], m[i + 5], m[i + 6]], [cx, cy, cz] = [m[i + 8], m[i + 9], m[i + 10]], k = [by * cz - bz * cy, bz * cx - bx * cz, bx * cy - by * cx], det = ax * k[0] + ay * k[1] + az * k[2]; if (Math.abs(det) < 1e-9) return false;
  const inv = (x, y, z) => { x -= m[i + 12]; y -= m[i + 13]; z -= m[i + 14]; return [(x * k[0] + y * k[1] + z * k[2]) / det, (ax * (y * cz - z * cy) + ay * (z * cx - x * cz) + az * (x * cy - y * cx)) / det, (ax * (by * z - bz * y) + ay * (bz * x - bx * z) + az * (bx * y - by * x)) / det] }, p = inv(...a), q = inv(...b); let t0 = 0, t1 = 1;
  for (const [n, lo, hi] of [[0, -.5, .5], [1, 0, 1], [2, 0, 1]]) { const d = q[n] - p[n]; if (Math.abs(d) < 1e-9) { if (p[n] < lo || p[n] > hi) return false; continue } const u = (lo - p[n]) / d, v = (hi - p[n]) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)) } return t0 < t1;
}
/** does the line a to b pass through a triangle? */
function pierced([A, B, D], a, b) {
  const s = (p, q) => [q[0] - p[0], q[1] - p[1], q[2] - p[2]], x = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], d = s(a, b), e = s(A, B), f = s(A, D), h = x(d, f), g = dot(e, h); if (Math.abs(g) < 1e-9) return false;
  const c = s(A, a), u = dot(c, h) / g; if (u < 0 || u > 1) return false; const q = x(c, e), v = dot(d, q) / g; if (v < 0 || u + v > 1) return false; const t = dot(f, q) / g; return t >= 0 && t <= 1;
}
export function clashes(R, o, list) {
  const T = {}, C = 4, grid = new Map(), B = o.inst.box?.m || [], key = (x, z) => Math.floor(x / C) + ',' + Math.floor(z / C);
  for (let i = 0; i < B.length; i += 16) { const ex = Math.abs(B[i]) / 2, fx = Math.abs(B[i + 2]) / 2, x = B[i + 12] + B[i + 8] / 2, z = B[i + 14] + B[i + 10] / 2, hx = ex + Math.abs(B[i + 8]) / 2, hz = fx + Math.abs(B[i + 10]) / 2; for (let gx = Math.floor((x - hx) / C); gx <= Math.floor((x + hx) / C); gx++) for (let gz = Math.floor((z - hz) / C); gz <= Math.floor((z + hz) / C); gz++) { const k = gx + ',' + gz; grid.get(k)?.push(i) || grid.set(k, [i]) } }
  const tris = new Map(); for (const k in o.mesh) if (SOLID.test(k)) { const { p, i: I } = o.mesh[k]; for (let t = 0; t < I.length; t += 3) { const V = [0, 1, 2].map(j => p.slice(I[t + j] * 3, I[t + j] * 3 + 3)), X = V.map(v => v[0]), Z = V.map(v => v[2]); for (let gx = Math.floor(Math.min(...X) / C); gx <= Math.floor(Math.max(...X) / C); gx++) for (let gz = Math.floor(Math.min(...Z) / C); gz <= Math.floor(Math.max(...Z) / C); gz++) { const q = gx + ',' + gz; tris.get(q)?.push(V) || tris.set(q, [V]) } } }
  const hit = (a, b) => { const k = key((a[0] + b[0]) / 2, (a[2] + b[2]) / 2); for (const i of grid.get(k) || []) if (through(B, i, a, b)) return true; for (const V of tris.get(k) || []) if (pierced(V, a, b)) return true; return false }, note = (w, x, z) => { T[w] = (T[w] || 0) + 1; if (list) { const q = R.path.nearest(x, z); list.push([w, q.s, q.x]) } };
  for (const k in UPRIGHT) { const m = o.inst[k]?.m || []; for (let i = 0; i < m.length; i += 16) { const h = UPRIGHT[k][1], x = m[i + 12], y = m[i + 13], z = m[i + 14]; if (hit([x, y + .5, z], [x + m[i + 4] * h, y + h, z + m[i + 6] * h])) note(k + ' through a building or verandah', x, z) } }
  for (const p of o.people) if (p.pose !== 'sit' && (hit([p.x, p.y + .35, p.z], [p.x, p.y + 1.65, p.z]) || [.2, .5, 1.1].some(h => hit([p.x - .1, p.y + h, p.z], [p.x + .1, p.y + h, p.z]) || hit([p.x, p.y + h, p.z - .1], [p.x, p.y + h, p.z + .1])))) note('person inside something solid', p.x, p.z);
  return T;
}
