// What stands round an Auckland street that is made up, or only partly known: the mapped neighbourhood, or rows of houses.
import { neighbourhood } from '../around/around.js';
import { invent } from '../around/record.js';
import { surveyed } from '../around/survey.js';
import { paint } from '../matter.js';
import { inside } from '../real/geom.js';
import { siteOf } from '../real/landmarks.js';
import { ownAt } from '../same.js';
import { PLASTER, kit, pick } from './auckland-kit.js';
import { AKL_LOTS } from './auckland-lots.js';
import { house, shed } from './auckland-villas.js';
import { BUILDINGS, ROADS } from './valley-road-map.js';
import { denseAround } from './auckland-dense.js';

/** the real houses, larger buildings and streets close behind the shops. Returns where the buildings it drew stand */
function aklMap(o, R, r, rec) {
  const { path, bl } = R,
    drawn = [],
    lots = rec.land.filter(l => l.k === 'parking'), // these get their own rows of cars
    c = R.cross.find(c => c.name === 'Valley Road'),
    at = (x, z) => path.nearest(x, z),
    lat = (x, z) => {
      const n = at(x, z),
        f = path.at(n.s),
        q = path.pos(n.s, 0),
        ex = (x - q[0]) * f.tx + (z - q[1]) * f.tz;
      return [n.s + ex, (x - q[0]) * -f.tz + (z - q[1]) * f.tx];
    },
    lines = [];
  for (const [name, w, P] of ROADS) {
    const arm = R.cross.some(q => q.name === name) || /Walters|Carrick/.test(name);
    for (let i = 0; i < P.length - 1; i++) {
      const [a, b] = [P[i], P[i + 1]],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        n = Math.ceil(l / 7),
        u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      if (l < 0.5) continue;
      lines.push([a, b]);
      for (let k = 0; k < n; k++) {
        const f = [(k / n) * l - (k ? 0 : w * 0.2), ((k + 1) / n) * l + (k === n - 1 ? w * 0.2 : 0)],
          m = [a[0] + (u[0] * (f[0] + f[1])) / 2, a[1] + (u[1] * (f[0] + f[1])) / 2],
          X = Math.abs(lat(...m)[1]);
        if (X < bl + 5 || (arm && X < bl + 93)) continue;
        for (const [h, y, mat] of [
          [w / 2 + 3, 0.0, 'flags'],
          [w / 2, 0.03, 'asphalt'],
        ]) {
          const v = (t, e) => [a[0] + u[0] * t - u[1] * h * e, y, a[1] + u[1] * t + u[0] * h * e];
          o.quad(
            mat,
            v(f[0], -1),
            v(f[0], 1),
            v(f[1], 1),
            v(f[1], -1),
            [0, 1, 0],
            [-h, f[0], h, f[0], h, f[1], -h, f[1]],
          );
        }
      }
    }
  }
  if (R.st.dense) return drawn;
  const near = (x, z) => {
    let m = 1e9,
      q;
    for (const [a, b] of lines) {
      const dx = b[0] - a[0],
        dz = b[1] - a[1],
        t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))),
        px = a[0] + dx * t,
        pz = a[1] + dz * t,
        d = Math.hypot(x - px, z - pz);
      if (d < m) ((m = d), (q = [(px - x) / d, (pz - z) / d]));
    }
    return [q, m];
  };
  for (const [x, z, w, d, an, big] of BUILDINGS) {
    const [s, X] = lat(x, z);
    if (Math.abs(X) < bl + 9) continue;
    let U = [Math.cos(an), -Math.sin(an)],
      N = [-U[1], U[0]],
      W = w,
      D = d;
    const dist = Math.hypot(x, z);
    if (big) {
      const h = 4.6 + r() * 2.4,
        O = [x - (U[0] * W) / 2 + (N[0] * D) / 2, z - (U[1] * W) / 2 + (N[1] * D) / 2],
        K = kit(o, O, U, N, W, D),
        c = pick(r, PLASTER);
      o.seat(
        { O, U, N, w: W, d: D },
        () => {
          for (const [f, l] of [
            [K.F, W],
            [K.R, D],
            [K.L, D],
            [K.B, W],
          ]) {
            K.quad('precast', f, 0, 0, l, h, 0, paint(c));
            K.box(f, l / 2, h - 0.15, -0.1, l, 0.3, 0.25, [0.62, 0.62, 0.59]);
            if (dist < 260) shed(o, K, f, l, h, c, r);
          }
          K.slope(
            'roof',
            [
              [0, 0, h],
              [W, 0, h],
              [W, D, h],
              [0, D, h],
            ],
            [0.33, 0.34, 0.34],
          );
          if (dist < 260)
            for (let i = 0; i < (W * D) / 130; i++) {
              const u = 2 + r() * (W - 4),
                v = -2 - r() * (D - 5),
                a = r();
              if (Math.abs(lat(...K.P(K.F, u, h, v).filter((_, i) => i !== 1))[1]) < bl + 19) continue;
              /* would poke through the shops in front */ a < 0.5
                ? K.inst('hvac', K.F, u, h, v, 0.7, 0.7, 0.7, [0.66, 0.67, 0.68])
                : K.box(K.F, u, h, v, 1, 0.35, 2.2, [0.55, 0.6, 0.62]);
            }
        },
        true,
      );
      o.boxes.push({
        x: x - (U[0] * W) / 2 + (N[0] * D) / 2,
        z: z - (U[1] * W) / 2 + (N[1] * D) / 2,
        ux: U[0],
        uz: U[1],
        w: W,
        d: D,
        h,
        c: [0.5, 0.5, 0.48],
      });
      drawn.push([x, z]);
      continue;
    }
    const [q] = near(x, z);
    for (let k = 0; k < 4 && N[0] * q[0] + N[1] * q[1] < 0.7; k++) {
      [U, N] = [N, [-N[1], N[0]]];
      [W, D] = [D, W];
    }
    if (dist < 185 && W > 6.5 && D > 7 && W < 20)
      house(o, {
        O: [x - U[0] * (W / 2 + 1.1) + (N[0] * D) / 2, z - U[1] * (W / 2 + 1.1) + (N[1] * D) / 2],
        U,
        N,
        w: W + 2.2,
        d: D,
        rnd: r,
        set: 0,
        garden: 0,
      });
    else continue; // drawn with the rest of the neighbourhood
    drawn.push([x, z]);
  }
  // sealed yards and customer parking behind the shops
  for (const [sd, a, b, x1] of [
    [1, -112, -14, 74],
    [1, 14, 128, 66],
    [-1, -133, -26, 50],
    [-1, 36, 128, 46],
  ]) {
    const C = c.s + c.arms[1].o;
    for (let s = a; s < b - 1; s += 14) {
      const e = Math.min(b, s + 14),
        v = (s, x) => {
          const p = path.pos(C + s, sd * x);
          return [p[0], 0.008, p[1]];
        };
      const n = o.G ? Math.ceil((x1 - bl - 19) / 7) : 1;
      for (let j = 0; j < n; j++) {
        const a = bl + 19 + ((x1 - bl - 19) * j) / n,
          b = bl + 19 + ((x1 - bl - 19) * (j + 1)) / n,
          Q = [v(s, a), v(s, b), v(e, b), v(e, a)];
        o.quad('asphalt', ...(sd > 0 ? Q : [Q[1], Q[0], Q[3], Q[2]]), [0, 1, 0], [a, s, b, s, b, e, a, e]);
      }
    }
    for (const x of [bl + 27, bl + 33, bl + 47, bl + 53])
      if (x < x1 - 2)
        for (let s = a + 3; s < b - 3; s += 2.7) {
          const p = path.pos(C + s, sd * x),
            f = path.at(C + s),
            r = ownAt(p[0], p[1]);
          if (
            r() < 0.6 &&
            !lots.some(l => inside(l.p, p[0], p[1])) &&
            !BUILDINGS.some(q => {
              const ex = p[0] - q[0],
                ez = p[1] - q[1],
                ca = Math.cos(q[4]),
                sa = -Math.sin(q[4]);
              return (
                Math.abs(ex * ca + ez * sa) < q[2] / 2 + 3 && Math.abs(-ex * sa + ez * ca) < q[3] / 2 + 3
              );
            })
          ) {
            const g = r() * 0.7 + 0.05;
            o.at(
              r() < 0.4 ? 'suv' : r() < 0.6 ? 'sedan' : 'hybrid',
              p[0],
              0.01,
              p[1],
              -f.tz,
              f.tx,
              1,
              r() < 0.2 ? [0.3, 0.03, 0.03] : r() < 0.2 ? [0.05, 0.1, 0.25] : [g, g, g * 1.03],
            );
          }
        }
  }
  return drawn;
}

/** everything beyond the shops: the surveyed neighbourhood on Dominion Road, one laid out to suit anywhere else */
export function aklBackdrop(o, R, r) {
  if (R.st.dense) {
    const rec = surveyed(siteOf(R.st)) || invent(R, 'nz', r);
    aklMap(o, R, r, rec); // the streets alone
    return denseAround(o, R, r, rec);
  }
  const { path, L, bl } = R,
    map = R.st.lots === 'valley' && R.cross.some(c => c.name === 'Valley Road'), // laid out from that junction, which people can take away
    rec = (map && surveyed(siteOf(R.st))) || invent(R, 'nz', r),
    drawn = map ? aklMap(o, R, r, rec) : [],
    near = new Map();
  for (const d of drawn)
    for (let i = -1; i < 2; i++)
      for (let k = -1; k < 2; k++) {
        const q = Math.floor(d[0] / 10) + i + ',' + (Math.floor(d[1] / 10) + k);
        (near.get(q) || near.set(q, []).get(q)).push(d);
      }
  // how far the shops run on each side: all the way, or as far as they really do
  const J = map && surveyed(siteOf(R.st)) && R.cross.find(c => !c.ghost && !c.minor),
    ends = J
      ? ['L', 'R'].map(k => {
          const l = AKL_LOTS.valley[k],
            o0 = J.s + J.arms[1].o;
          return [l[0].a + o0 - 2, l.at(-1).b + o0 + 2];
        })
      : null,
    shops = (s, x) => !ends || (s > ends[x < 0 ? 0 : 1][0] && s < ends[x < 0 ? 0 : 1][1]);
  const arm = (s, x) =>
    Math.abs(x) < bl + 95 &&
    R.cross.some(c => {
      const a = c.arms[x < 0 ? 0 : 1];
      return a && Math.abs(s - c.s - a.o - a.k * (Math.abs(x) - bl)) < a.hw + 0.5;
    });
  // a mapped building behind the shops can be long enough to come out through their fronts
  const through = b =>
    (b.parts || []).some(([u, v, w, d]) =>
      [-0.5, 0, 0.5].some(i =>
        [-0.5, 0, 0.5].some(j => {
          const [e, g] = [u + i * w, v + j * d];
          const q = path.nearest(b.x + b.c * e - b.s * g, b.z + b.s * e + b.c * g);
          return q.s > -R.ext[0] && q.s < L + R.ext[1] && shops(q.s, q.x) && Math.abs(q.x) < bl + 11;
        }),
      ),
    );
  const behind = map ? { ...rec, bld: rec.bld.filter(b => !through(b)) } : rec;
  neighbourhood(o, R, behind, (x, z, size) => {
    if (
      size === 0 &&
      near.get(Math.floor(x / 10) + ',' + Math.floor(z / 10))?.some(d => Math.hypot(d[0] - x, d[1] - z) < 7)
    )
      return true;
    if (Math.abs(x) > 700 && Math.abs(z) < 300) return false; // well off to the side
    const q = path.nearest(x, z),
      across = Math.abs(q.x);
    if (q.s < -R.ext[0] - 4 || q.s > L + R.ext[1] + 4) return false; // past the end of the scene's own street, the mapped one takes over
    if (across > bl + 95) return false;
    return (
      across < bl + (shops(q.s, q.x) ? (size ? 15 + size * 0.5 : 19) : size ? 1 + size * 0.3 : 3) ||
      arm(q.s, q.x)
    );
  });
  if (map) return;
  const put = (k, s, x, sc, c) => {
    const p = path.pos(s, x);
    o.at(k, p[0], -1, p[1], 0, 1, sc, c);
  };
  put('cone', -640, -60, [300, 34, 260], [0.5, 0.62, 0.4]);
  put('cone', 90, 1060, [230, 62, 250], [0.5, 0.62, 0.4]);
  put('cone', -420, 1120, [260, 22, 240], [0.5, 0.62, 0.4]);
}
