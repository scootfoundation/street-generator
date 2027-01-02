// Where the view from a balcony stands on a real street: the spot with the least in the way, as a tree or a lamp post right
// in front of the camera hides the very street one came to see. Among clear spots, one with the skyline in sight wins.
import * as T from 'three';

const NEAR = 24, // things further off than this are part of the view
  ACROSS = 13, // rays over the picture
  DOWN = 8,
  LENS = 45;

/** crowns and posts round a street as the view draws them: { crowns: [[x, y, z, half width, half height]], posts: [[x, z, weight]] } */
function standing(view) {
  const { inst } = view.out,
    crowns = [],
    posts = []; // with how much each one spoils: a street light's arm is as high as the camera and crosses the whole picture
  for (const k in inst) {
    const M = inst[k].m;
    if (/^(lamp|sig(nal|lamp))/.test(k)) for (let i = 0; i < M.length; i += 16) posts.push([M[i + 12], M[i + 14], /^(sig)?lamp/.test(k) ? 0.5 : 0.2]);
    if (k === 'nikau') {
      const top = palm(view.props.nikau);
      for (let i = 0; i < M.length; i += 16) {
        const s = M[i + 5];
        crowns.push([M[i + 12], M[i + 13] + (top - 1.1) * s, M[i + 14], 2 * s, 1.3 * s]);
      }
      continue;
    }
    const tree = !/bush/.test(k) && view.as.trees[k]?.lo.filter(([, m]) => /^leaf/.test(m));
    if (!tree?.length) continue;
    const b = new T.Box3();
    for (const [g] of tree) {
      g.computeBoundingBox();
      b.union(g.boundingBox);
    }
    const wide = (b.max.x - b.min.x + b.max.z - b.min.z) / 4,
      mid = (b.max.y + b.min.y) / 2,
      half = (b.max.y - b.min.y) / 2;
    for (let i = 0; i < M.length; i += 16)
      crowns.push([
        M[i + 12],
        M[i + 13] + mid * M[i + 5],
        M[i + 14],
        wide * 0.85 * Math.hypot(M[i], M[i + 2]),
        half * 0.9 * M[i + 5],
      ]);
  }
  return { crowns, posts };
}

/** how tall a palm is */
function palm(parts) {
  let y = 0;
  for (const { g } of parts) {
    g.computeBoundingBox();
    y = Math.max(y, g.boundingBox.max.y);
  }
  return y;
}

/** does the ray from p along unit vector d meet the crown within `far` metres? */
function meets(c, p, d, far) {
  const k = c[3] / c[4], // heights stretched, so the crown is a ball
    x = c[0] - p.x,
    y = (c[1] - p.y) * k,
    z = c[2] - p.z,
    l = Math.hypot(d.x, d.y * k, d.z),
    a = (x * d.x + y * d.y * k + z * d.z) / l,
    off = x * x + y * y + z * z - a * a;
  if (off > c[3] * c[3]) return false;
  const half = Math.sqrt(c[3] * c[3] - off);
  return a + half > 0 && (a - half) / l < far;
}

/** how much of the picture is hidden by things close by: 0 nothing, 1 all of it. The middle counts most */
function hidden({ crowns, posts }, p, t, aspect) {
  const f = t.clone().sub(p).normalize(),
    r = new T.Vector3(-f.z, 0, f.x).normalize(),
    u = new T.Vector3().crossVectors(r, f),
    h = Math.tan((LENS * Math.PI) / 360),
    close = crowns.filter(c => Math.hypot(c[0] - p.x, c[2] - p.z) < NEAR + c[3]);
  let lost = 0,
    all = 0;
  for (let j = 0; j < DOWN; j++)
    for (let i = 0; i < ACROSS; i++) {
      const x = ((i + 0.5) / ACROSS) * 2 - 1,
        y = ((j + 0.5) / DOWN) * 2 - 1,
        w = Math.max(0.15, 1.6 - 1.3 * x * x - (y + 0.15) ** 2), // most of all the street itself, just below the middle
        d = f.clone().addScaledVector(r, x * h * aspect).addScaledVector(u, y * h).normalize();
      all += w;
      if (close.some(c => meets(c, p, d, NEAR))) lost += w;
    }
  lost /= all;
  for (const [x, z, w] of posts) {
    const on = (x - p.x) * f.x + (z - p.z) * f.z,
      side = Math.abs((x - p.x) * r.x + (z - p.z) * r.z);
    if (on > 0 && on < 20 && side < on * 0.7 + 1) lost += w * (1 - on / 20);
  }
  return lost;
}

/** how much of the skyline shows between the houses: the heights of the visible buildings in radians, added up */
function skylineSeen({ crowns }, S, H, p, t, aspect) {
  const gaze = Math.atan2(t.z - p.z, t.x - p.x),
    dip = Math.atan2(t.y - p.y, Math.hypot(t.x - p.x, t.z - p.z)),
    half = Math.atan(Math.tan((LENS * Math.PI) / 360) * aspect),
    top = dip + (LENS * Math.PI) / 360,
    at = S.path.nearest(p.x, p.z),
    dir = S.path.at(at.s),
    open = new Map(); // which bearings are open, asked once a degree
  let sum = 0;
  for (const q of S.sky || []) {
    const x = q.x - p.x,
      z = q.z - p.z,
      d = Math.hypot(x, z),
      a = Math.atan2(z, x);
    let off = a - gaze;
    off -= Math.round(off / (2 * Math.PI)) * 2 * Math.PI;
    if (q.d < 900 || Math.abs(off) > half) continue;
    const up = Math.atan2(H(q.x, q.z) + q.h * 0.7 - p.y, d); // the upper part is what one sees of it
    if (up > top) continue;
    const k = Math.round(a * 57) + ',' + Math.round(up * 57);
    if (!open.has(k)) open.set(k, clearAlong(x / d, z / d, Math.tan(up)));
    if (open.get(k)) sum += q.h / d;
  }
  return sum;

  function clearAlong(dx, dz, rise) {
    const over = Math.abs(dz * dir.tx - dx * dir.tz), // how fast the ray leaves the street
      wall = over > 0.02 ? (S.bl + Math.abs(at.x)) / over : 1e9;
    if (wall < 250 && p.y + wall * rise < H(p.x + dx * wall, p.z + dz * wall) + 13) return false;
    for (let m = 60; m < 900; m += 40) if (p.y + m * rise < H(p.x + dx * m, p.z + dz * m)) return false;
    const d = new T.Vector3(dx, rise, dz).normalize();
    return !crowns.some(c => meets(c, p, d, 200));
  }
}

/** the best of some places to look from. spots: [{ p, t, cost }], camera and target as vectors; cost: a small preference, 0 to about .2 */
export function clearestSpot(view, spots) {
  const S = view.S,
    things = standing(view),
    aspect = Math.max(1, view.cam.aspect || 1.6),
    H = (x, z) => view.H(x, z);
  let best = null;
  for (const q of spots) {
    q.hidden = hidden(things, q.p, q.t, aspect);
    q.seen = skylineSeen(things, S, H, q.p, q.t, aspect);
    q.score = q.hidden + q.cost - Math.min(0.15, q.seen * 0.3);
    if (!best || q.score < best.score) best = q;
  }
  return best;
}
