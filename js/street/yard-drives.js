// Where vehicles cross the footpath into industrial yards: read from the lanes on the map that meet the street. Handed to
// driveways.js, which drops the kerb and lays the crossings. No renderer.

/** whether a street runs past enough yards to be drawn with them */
export const works = R => !!R.geo && !!R.where.nz && !!R.area && R.area.share('industrial') > 0.3;
/** whether a spot beside it has yards and houses along the footpath, not shops */
export const yardBeside = (R, s, side) => !/shops|centre|mall/.test(R.area.beside(s, side));

/** [{ s, side, w, m }]: how far along, which side, how wide and what it is laid in */
export function yardDrives(R) {
  const out = [];
  if (!works(R)) return out;
  const { path, bl, L } = R,
    at = p => path.nearest(...p);
  for (const r of R.geo.roads) {
    if (r.k !== 'svc') continue;
    for (let i = 1; i < r.p.length; i++) {
      const a = at(r.p[i - 1]),
        b = at(r.p[i]);
      if (Math.abs(a.x) > bl === Math.abs(b.x) > bl || Math.abs(a.s - b.s) > 60) continue;
      const side = Math.sign(Math.abs(a.x) > bl ? a.x : b.x),
        f = (side * bl - a.x) / (b.x - a.x),
        s = a.s + (b.s - a.s) * f;
      if (!(f >= 0 && f <= 1) || s < 4 || s > L - 4 || !yardBeside(R, s, side)) continue;
      if (out.some(q => q.side === side && Math.abs(q.s - s) < 11)) continue;
      out.push({
        s,
        side,
        w: Math.min(8.5, Math.max(6, r.w + 1.5)),
        m: Math.abs(Math.sin(s * 12.9)) < 0.5 ? 'asphalt' : 'drive',
      });
    }
  }
  return out;
}

/** whether a place on the street is part of a crossing */
export const onDrive = (R, s, x) =>
  (R.drives || []).some(q => q.side * x > 0 && Math.abs(s - q.s) < q.w / 2 + 0.7);
