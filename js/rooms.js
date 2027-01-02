// Keeps the rooms behind shop windows inside their building. A mapped building rarely has square corners, so a square
// room can come out through a slanting side wall. Only the path tracer builds these rooms; the live view paints them.
const SET = 0.38, // the glass stands this far back from the wall
  DEEP = 3.6, // and the room is this deep (shops.js)
  WALL = 0.12;

/**
 * How a room must narrow, or null if a square one fits. faces: the building's walls in order, f: the one with the shop,
 * u0 to u1: the glass along it. left and right are limits along the wall, [at the front, change per metre of depth].
 */
export function fitRoom(faces, f, u0, u1) {
  const i = faces?.indexOf(f) ?? -1;
  if (i < 0) return null;
  const n = faces.length,
    a = faces[(i + n - 1) % n],
    b = faces[(i + 1) % n],
    along = g => g.ux * f.ux + g.uz * f.uz,
    back = g => -(g.ux * f.nx + g.uz * f.nz),
    left = back(a) < -0.05 ? Math.max(0, along(a) / back(a)) : 0,
    right = back(b) > 0.05 ? Math.min(0, along(b) / back(b)) : 0;
  let deep = DEEP; // the nearest wall behind
  for (const u of [0.02, 0.25, 0.5, 0.75, 0.98].map(t => u0 + (u1 - u0) * t))
    for (const g of faces) {
      if (g === f || g === a || g === b) continue;
      const x = f.ox + f.ux * u - g.ox,
        z = f.oz + f.uz * u - g.oz,
        k = -f.nx * g.uz + f.nz * g.ux;
      if (Math.abs(k) < 1e-6) continue;
      const d = (g.ux * z - g.uz * x) / -k,
        at = (x - f.nx * d) * g.ux + (z - f.nz * d) * g.uz;
      if (d > SET && at > 0 && at < g.W) deep = Math.min(deep, Math.max(0.6, d - SET - WALL));
    }
  const end = SET + deep,
    fits = deep === DEEP && left * end + WALL <= u0 && f.W + right * end - WALL >= u1;
  if (fits) return null;
  return {
    x: f.ox + (f.ux * (u0 + u1)) / 2 - f.nx * SET,
    z: f.oz + (f.uz * (u0 + u1)) / 2 - f.nz * SET,
    u0,
    u1,
    left: [WALL, left],
    right: [f.W - WALL, right],
    deep,
  };
}

/** a room 1 wide and DEEP metres deep, drawn in to its limits */
export function squeeze(g, { u0, u1, left, right, deep }) {
  const q = g.clone(),
    p = q.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const back = (-p.getZ(i) * deep) / DEEP,
      d = SET + back,
      lo = Math.max(u0, left[0] + left[1] * d),
      hi = Math.max(lo + 0.05, Math.min(u1, right[0] + right[1] * d)),
      u = lo + (hi - lo) * (p.getX(i) + 0.5);
    p.setX(i, (u - u0) / (u1 - u0) - 0.5);
    p.setZ(i, -back);
  }
  return q;
}
