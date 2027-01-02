// Where vehicles cross the footpath into a yard: read from the lanes on the map that meet the street. The kerb and the
// footpath drop there (ramps.js) and the crossing itself is laid on top. Industrial streets only, so far. No renderer.
const made = new WeakMap();

/** whether a street runs past enough yards to be drawn with them, and a spot beside it where the footpath is not a shopping one */
export const works = R => !!R.geo && !!R.where.nz && !!R.area && R.area.share('industrial') > 0.3;
export const yardBeside = (R, s, side) => !/shops|centre|mall/.test(R.area.beside(s, side));

/** [{ s, side, half, w }]: how far along, which side, half the width that drops fully */
export function drivesOf(R) {
  if (made.has(R)) return made.get(R);
  const out = [];
  made.set(R, out);
  if (!works(R)) return out;
  const { path, bl, L, cross } = R,
    at = p => {
      const q = path.nearest(...p);
      return { s: q.s, x: q.x, d: q.d };
    },
    free = s => s > 4 && s < L - 4 && !cross.some(c => Math.abs(s - c.s) < c.hw + 7);
  for (const r of R.geo.roads) {
    if (r.k !== 'svc') continue;
    for (let i = 1; i < r.p.length; i++) {
      const a = at(r.p[i - 1]),
        b = at(r.p[i]);
      if (Math.abs(a.x) > bl === Math.abs(b.x) > bl || Math.abs(a.s - b.s) > 60) continue;
      const side = Math.sign(Math.abs(a.x) > bl ? a.x : b.x),
        f = (side * bl - a.x) / (b.x - a.x),
        s = a.s + (b.s - a.s) * f;
      if (
        !(f >= 0 && f <= 1) ||
        !yardBeside(R, s, side) ||
        !free(s) ||
        out.some(q => q.side === side && Math.abs(q.s - s) < 11)
      )
        continue;
      const w = Math.min(8.5, Math.max(6, r.w + 1.5));
      out.push({ s, side, w, half: w / 2 });
    }
  }
  return out;
}

/** whether a place on the street is part of a crossing */
export const onDrive = (R, s, x) => drivesOf(R).some(q => q.side * x > 0 && Math.abs(s - q.s) < q.half + 0.7);

/** the crossings themselves, from the building line to the kerb, wider at the road */
export function layDrives(o, R, kerbAt) {
  for (const q of drivesOf(R)) {
    const k = kerbAt(R, q.s, q.side);
    if (!k) continue;
    const old = Math.abs(Math.sin(q.s * 12.9)) < 0.5,
      m = o.m(old ? 'footseal' : 'slab'),
      col = old ? [0.8, 0.8, 0.8] : [0.86, 0.86, 0.84],
      base = m.p.length / 3,
      deep = Math.abs(q.side * R.bl - k.x),
      rows = Math.max(3, Math.ceil(deep / 0.5)),
      n = 8;
    for (let i = 0; i <= rows; i++) {
      const v = 0.16 + ((deep - 0.16) * i) / rows,
        w = q.half + 0.5 * Math.max(0, 1 - v / 1.2);
      for (let j = 0; j <= n; j++) {
        const s = q.s - w + (2 * w * j) / n,
          p = R.path.pos(s, k.x + q.side * v);
        m.p.push(p[0], 0.1535, p[1]);
        m.n.push(0, 1, 0);
        m.uv.push(s, v);
        m.c.push(...col);
      }
    }
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < n; j++) {
        const a = base + i * (n + 1) + j,
          [b, c, d] = [a + 1, a + n + 2, a + n + 1];
        m.i.push(...(q.side > 0 ? [a, c, b, a, d, c] : [a, b, c, a, c, d]));
      }
  }
}
