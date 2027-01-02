// Auckland's street trees: tītoki, pōhutukawa, London plane and nīkau palm.
// Species follow a survey of 546 Auckland streets (RNZIH Journal 17(1), 2014: tītoki on the most streets, and "widely
// planted on the volcanic soils of central Auckland") and what people have recorded around Valley Road on iNaturalist.
// Shapes, leaves and bark were matched by eye to photos of trees in Auckland. Nothing here is copied from a photo or a model.
//
// Each tree grows towards points scattered through its crown, so its limbs fork and fill the crown as real ones do.
// The live view hangs pictures of leafy sprays on the same kind of skeleton that the path-traced picture gives modelled leaves.
import * as T from 'three';
import { Bld } from '../geoms.js';
import { wrap } from '../textures.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const UP = V(0, 1, 0);
const TAU = Math.PI * 2;
const GOLD = 2.39996;
const rand = s => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/**
 * fork: height where the trunk divides. stems: how many main limbs rise from it, and how far from upright they start and end, in radians.
 * low: no leaves below this. at, size: middle and half-size of the crown. lumps: how far the crown breaks into clumps.
 * trunk: radius at chest height. card, cards: size and number of leafy sprays in the live view. sprigs: side shoots on each shoot in a finished picture.
 * All in metres, for a street tree some 20 years old. Proportions were corrected against trees on Google Street View: see README.
 */
const KIND = {
  titoki: {
    seed: 9,
    fork: 1.45,
    stems: [4, 0.46, 0.3],
    low: 2.55,
    at: 5.1,
    size: [2.8, 2.75],
    lumps: 0.36,
    trunk: 0.125,
    points: 1000,
    card: 0.74,
    cards: 1400,
    sprigs: 3,
    droop: 0.5,
    bark: [1, 1, 1],
  },
  pohutukawa: {
    seed: 12,
    fork: 1.9,
    stems: [4, 0.42, 0.72],
    low: 2.3,
    at: 4.6,
    size: [2.9, 2.5],
    lumps: 0.44,
    trunk: 0.18,
    points: 1250,
    card: 0.6,
    cards: 2100,
    sprigs: 3,
    droop: -0.25,
    bark: [1, 1, 1],
  },
  planetree: {
    seed: 4,
    fork: 3,
    stems: [5, 0.5, 0.78],
    low: 4.1,
    at: 7.1,
    size: [3.3, 3.2],
    lumps: 0.34,
    trunk: 0.15,
    points: 1150,
    card: 0.86,
    cards: 1650,
    sprigs: 4,
    droop: 0.3,
    bark: [0.95, 0.95, 0.92],
  },
};
export const AKL_TREES = Object.keys(KIND);

/** the skeleton: points, each with its parent, radius and how much hangs off it */
function skeleton(k, seed) {
  const r = rand(seed * 7919 + 5),
    [W, H] = k.size,
    lobes = [
      [0, k.at, 0, 0.6],
      [0.15, k.at + H * 0.62, 0.1, 0.46],
      [-0.1, k.at + H * 0.7, 0, 0.4],
    ];
  for (let i = 0; i < 11; i++) {
    const a = i * GOLD + r(),
      h = -0.5 + (i / 10) * 1.3,
      e = Math.sqrt(Math.max(0, 1 - h * h)) * (0.6 + r() * 0.2);
    lobes.push([Math.cos(a) * e * W, k.at + h * H * 0.62, Math.sin(a) * e * W, k.lumps * (0.85 + r() * 0.45)]);
  }
  const points = [];
  while (points.length < k.points) {
    const [x, y, z, q] = lobes[(r() * lobes.length) | 0],
      a = r() * TAU,
      c = r() * 2 - 1,
      e = Math.sqrt(1 - c * c),
      d = (0.35 + 0.65 * Math.cbrt(r())) * q,
      p = V(x + Math.cos(a) * e * d * W, y + c * d * H, z + Math.sin(a) * e * d * W);
    if (p.y > k.low + Math.max(0, 1 - Math.hypot(p.x, p.z) / (W * 0.6)) * 0.8) points.push(p); // the underside is hollow round the trunk
  }
  const N = [],
    add = (p, up) => N.push({ p, up, kids: [], r: 0, n: 0 }) - 1,
    step = 0.27;
  let last = add(V(0, -0.05, 0), -1);
  for (let y = 0.25; y < k.fork; y += 0.3) last = add(V(Math.sin(seed) * 0.03 * y, y, Math.cos(seed * 2) * 0.03 * y), last);
  // the trunk ends in a few heavy limbs, which arch out and up to the edge of the crown
  const trunk = N.length - 1,
    [many, lean0, lean1] = k.stems,
    spin = r() * TAU,
    top = k.at + H * 0.45;
  for (let i = 0; i < many; i++) {
    const a = spin + (i / many) * TAU + (r() - 0.5) * 0.45,
      steep = [1.2, 0.55, 1.05, 0.75, 1.1][i % 5], // some stand up inside the others
      e0 = lean0 * steep * (0.85 + r() * 0.3),
      e1 = lean1 * steep * (0.8 + r() * 0.4),
      tall = top - k.fork;
    last = trunk - (i % 2);
    for (let p = N[last].p; p.y < top && Math.hypot(p.x, p.z) < W * 0.62; p = N[last].p) {
      const e = e0 + (e1 - e0) * ((p.y - k.fork) / tall) + Math.sin(p.y * 1.9 + i * 2.3) * 0.14,
        b = a + Math.sin(p.y * 1.3 + i * 2) * 0.28;
      last = add(V(p.x + Math.sin(e) * Math.cos(b) * step, p.y + Math.cos(e) * step, p.z + Math.sin(e) * Math.sin(b) * step), last);
    }
  }
  const limbs = N.length;
  // every point pulls the nearest branch towards it, and is used up when a branch arrives
  let open = points.map(p => ({ p, at: 0, d: 1e9 })),
    from = 0;
  for (let turn = 0; turn < 70 && open.length; turn++) {
    const pull = new Map(),
      end = N.length;
    for (const o of open) {
      for (let i = Math.max(from, trunk + 1); i < end; i++) {
        const d = o.p.distanceToSquared(N[i].p);
        if (d < o.d) {
          o.d = d;
          o.at = i;
        }
      }
      const v = o.p.clone().sub(N[o.at].p).normalize();
      pull.has(o.at) ? pull.get(o.at).add(v) : pull.set(o.at, v);
    }
    from = end;
    for (const [i, v] of pull) {
      const was = N[i].up < 0 ? UP : N[i].p.clone().sub(N[N[i].up].p).normalize();
      v.normalize().addScaledVector(was, i < limbs ? 1 : 0.6).add(V((r() - 0.5) * 0.35, 0.06 + (r() - 0.5) * 0.3, (r() - 0.5) * 0.35));
      const j = add(N[i].p.clone().addScaledVector(v.normalize(), step), i);
      N[i].kids.push(j);
    }
    open = open.filter(o => {
      for (let i = from; i < N.length; i++) if (o.p.distanceToSquared(N[i].p) < 0.1) return false;
      return true;
    });
  }
  for (let i = 1; i < N.length; i++) if (!N[N[i].up].kids.includes(i)) N[N[i].up].kids.push(i);
  // ease out the kinks
  for (let turn = 0; turn < 3; turn++) {
    const at = N.map(q => q.p.clone());
    for (const q of N)
      if (q.up > 0 && q.kids.length) {
        const on = at[q.kids.reduce((a, j) => (j < a ? j : a))];
        q.p.multiplyScalar(0.5).addScaledVector(at[q.up], 0.25).addScaledVector(on, 0.25);
      }
  }
  // a limb is as thick as what it carries
  for (let i = N.length - 1; i >= 0; i--) {
    const q = N[i];
    q.n = 1 + q.kids.reduce((a, j) => a + N[j].n, 0);
    q.r = q.kids.length ? q.kids.reduce((a, j) => a + N[j].r ** 2.25, 0) ** (1 / 2.25) : 0.0065;
  }
  const f = k.trunk / N[3].r;
  for (const q of N) q.r *= 1 + (f - 1) * Math.min(1, q.r / N[3].r) ** 0.95;
  N[0].r *= 1.5;
  N[1].r *= 1.14;
  // it swells where it divides
  N[trunk].r = Math.max(N[trunk].r, k.trunk) * 1.22;
  N[trunk - 1].r *= 1.12;
  return N;
}

/** limbs as tapering tubes, thickest first so that a shortened list keeps the trunk and main limbs. least: leave out anything thinner */
function wood(N, least, lit) {
  const pos = [], nor = [], uv = [], col = [], ix = [], runs = [];
  const follow = (i, from) => {
    const run = from < 0 ? [] : [from];
    for (;;) {
      run.push(i);
      const kids = N[i].kids.slice().sort((a, b) => N[b].r - N[a].r);
      for (const j of kids.slice(1)) follow(j, i);
      if (!kids.length) break;
      i = kids[0];
    }
    runs.push(run);
  };
  follow(0, -1);
  const width = run => N[run[1] ?? run[0]].r;
  runs.sort((a, b) => width(b) - width(a));
  for (const run of runs) {
    const w = width(run);
    if (w < least || run.length < 2) continue;
    const sides = w > 0.1 ? 10 : w > 0.035 ? 6 : 4;
    // thickness changes little by little, and every limb ends in a twig
    const thick = run.map((i, q) => (q || run[0] === 0 ? N[i].r : Math.min(N[i].r, w * 1.3)));
    for (let turn = 0; turn < 6; turn++) for (let q = 2; q < run.length - 1; q++) thick[q] = (thick[q - 1] + thick[q] * 2 + thick[q + 1]) / 4;
    for (let q = 1; q < run.length; q++) thick[q] = Math.min(thick[q], 0.004 + 0.0095 * (run.length - 1 - q));
    let side = V(1, 0, 0), b = pos.length / 3, long = 0, rows = 0;
    for (let q = 0; q < run.length; q++) {
      const n = N[run[q]],
        d = N[run[Math.min(q + 1, run.length - 1)]].p.clone().sub(N[run[Math.max(q - 1, 0)]].p).normalize(),
        a = side.clone().addScaledVector(d, -side.dot(d));
      if (a.lengthSq() < 1e-4) a.set(d.y, -d.x, 0);
      side = a.normalize();
      const c = V().crossVectors(d, side),
        rad = thick[q],
        o = n.p.y < 2.5 ? 1 : 0.55 + 0.45 * lit(n.p); // dimmer deep in the leaves
      if (q) long += n.p.distanceTo(N[run[q - 1]].p);
      for (let j = 0; j <= sides; j++) {
        const t = (j / sides) * TAU,
          m = side.clone().multiplyScalar(Math.cos(t)).addScaledVector(c, Math.sin(t));
        pos.push(n.p.x + m.x * rad, n.p.y + m.y * rad, n.p.z + m.z * rad);
        nor.push(m.x, m.y, m.z);
        uv.push(j / sides, long * 0.5);
        col.push(o, o, o);
      }
      rows++;
      if (q && rad < least * 0.8) break;
    }
    for (let q = 0; q < rows - 1; q++)
      for (let j = 0; j < sides; j++) {
        const a = b + q * (sides + 1) + j,
          c = a + sides + 1;
        ix.push(a, a + 1, c, a + 1, c + 1, c);
      }
  }
  return geometry({ pos, nor, uv, col, ix });
}

function geometry({ pos, nor, uv, col, size = 3, ix }) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', uv ? new T.Float32BufferAttribute(uv, 2) : new T.BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  if (col) g.setAttribute('color', new T.Float32BufferAttribute(col, size));
  const n = pos.length / 3;
  ix ||= Array.from({ length: n }, (_, i) => i);
  g.setIndex(new T.BufferAttribute(n > 65535 ? Uint32Array.from(ix) : Uint16Array.from(ix), 1));
  return g;
}

/** where leaves grow: the outer ends of the limbs, with the way each points. Some are left bare in patches, so that sky shows through */
const shoots = N =>
  N.filter(q => q.up >= 0 && q.n <= 3 && Math.sin(q.p.x * 5.1 + q.p.y * 2.3) + Math.sin(q.p.z * 4.7 - q.p.y * 3.1) > -1.3).map(q => ({ p: q.p, d: q.p.clone().sub(N[q.up].p).normalize() }));

/** how much sky a point in the crown sees, 0 to 1: less with more shoots above it and close by */
function sunlit(S) {
  return p => {
    let n = 0;
    for (const q of S) {
      const x = q.p.x - p.x,
        y = q.p.y - p.y,
        z = q.p.z - p.z;
      if (y > -0.15 && x * x + z * z < 0.5 * (0.35 + y) ** 2 + 0.05) n += 1 / (1 + y * 0.35);
    }
    return Math.exp(-n / (S.length * 0.045));
  };
}

/** the middle of the leaves round about, so that each clump is lit as a rounded mass of its own */
function clump(S, p) {
  const c = V();
  let n = 0;
  for (const q of S)
    if (q.p.distanceToSquared(p) < 0.8) {
      c.add(q.p);
      n++;
    }
  return c.divideScalar(n);
}

/** pōhutukawa flower in clumps, a branch here and there ahead of the rest */
const inBloom = p => Math.hypot(p.x / 2.9, (p.y - 4.3) / 2.5, p.z / 2.9) > 0.7 && Math.sin(p.x * 2.9 + p.y + 1) + Math.sin(p.z * 3.1 - p.y * 1.3) + Math.sin(p.y * 2.1 + p.x * 1.7) > 1.3;

/** the live view's tree: limbs, and sprays of leaves as flat pictures. 4 corners and 6 indices a spray, which materials.js relies on */
function liveTree(name) {
  const k = KIND[name],
    N = skeleton(k, k.seed),
    r = rand(k.seed),
    pos = [], nor = [], uv = [], col = [], ix = [],
    S = shoots(N),
    lit = sunlit(S),
    each = k.cards / S.length;
  let owed = 0;
  for (const { p, d } of S) {
    const mass = p.clone().sub(clump(S, p)).multiplyScalar(2.2);
    for (owed += each; owed >= 1; owed--) {
      const bloom = name === 'pohutukawa' && inBloom(p) && r() < 0.6,
        a = r() * TAU,
        v = d.clone().multiplyScalar(0.55).add(V(Math.cos(a) * 0.85, 0.25 - k.droop * r() * 1.3, Math.sin(a) * 0.85)).normalize(),
        s = V().crossVectors(v, UP).applyAxisAngle(v, (r() - 0.5) * 2.2).normalize(),
        out = p.clone().sub(V(0, k.at - 0.8, 0)).normalize(),
        size = k.card * (0.72 + r() * 0.5);
      if (bloom) {
        // flowers lie flat against the outside of the crown
        v.addScaledVector(out, -v.dot(out)).addScaledVector(UP, 0.3).normalize();
        s.crossVectors(v, out).normalize();
      }
      const
        flat = V().crossVectors(s, v),
        n = out.clone().multiplyScalar(0.4).add(mass).addScaledVector(UP, 0.25).addScaledVector(flat, flat.y < 0 ? -0.4 : 0.4).normalize(),
        tone = 0.86 + r() * 0.28,
        u = name === 'pohutukawa' ? (bloom ? 0.5 : 0) : r() < 0.5 ? 0 : 0.5,
        turn = r() < 0.5,
        b = pos.length / 3,
        base = p.clone().addScaledVector(v, -size * (bloom ? 0.5 : 0.12));
      if (bloom) base.addScaledVector(out, 0.16);
      for (const [x, y] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) {
        const q = base.clone().addScaledVector(s, x * size).addScaledVector(v, y * size),
          o = (0.62 + 0.48 * lit(q)) * tone;
        pos.push(q.x, q.y, q.z);
        nor.push(n.x, n.y, n.z);
        uv.push(u + ((turn ? -x : x) + 0.5) * 0.5, y);
        col.push(o, o, o);
      }
      ix.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  return { b: wood(N, 0.011, lit), l: geometry({ pos, nor, uv, col, ix }), leaf: name, bark: 'bark_' + name, fine: 1 };
}

/** adds the three leafy trees to the loaded ones */
export function aklTrees(trees) {
  for (const k of AKL_TREES) trees[k] ||= liveTree(k);
}

/* ---- pictures of leaves and bark ---- */

const shade = ([h, s, l], r, d = 7) => `hsl(${h + (r() - 0.5) * 12},${s + (r() - 0.5) * 8}%,${l + (r() - 0.5) * d * 2}%)`;

/** one leaf drawn from its stalk along +x, folded along the middle */
function blade(c, l, w, fill, rib, blunt) {
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(0, 0);
    if (blunt) c.bezierCurveTo(l * 0.25, s * w * 0.72, l * 1.02, s * w * 0.78, l, 0);
    else c.bezierCurveTo(l * 0.2, s * w * 0.75, l * 0.7, s * w * 0.62, l, 0);
    c.closePath();
    c.globalAlpha = 1;
    c.fillStyle = fill;
    c.fill();
    if (s > 0) {
      c.globalAlpha = 0.16;
      c.fillStyle = '#000';
      c.fill();
    }
  }
  c.globalAlpha = 0.55;
  c.strokeStyle = rib;
  c.lineWidth = Math.max(1, w * 0.07);
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(l * 0.95, 0);
  c.stroke();
  c.globalAlpha = 1;
}
/** outline of a plane leaf: five pointed lobes, as [angle, distance] from the stalk end */
const LOBES = [
  [-2.6, 0.34],
  [-1.8, 0.72],
  [-1.32, 0.56],
  [-0.84, 0.94],
  [-0.42, 0.63],
  [0, 1],
  [0.42, 0.63],
  [0.84, 0.94],
  [1.32, 0.56],
  [1.8, 0.72],
  [2.6, 0.34],
];

const DRAW = {
  titoki(c, r) {
    // leaves like feathers: broad glossy leaflets along a stalk, hanging a little
    c.strokeStyle = '#6a6a3a';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(14, -180, 0, -330);
    c.stroke();
    for (let i = 0; i < 11; i++) {
      const y = -60 - i * 29,
        s = i % 2 ? 1 : -1,
        L = 128 + r() * 62,
        tone = r() < 0.05 ? [72, 34, 33] : [91, 29, 17 + r() * 11];
      c.save();
      c.translate(r() * 10 - 5, y);
      c.rotate(i > 9 ? -Math.PI / 2 : -Math.PI / 2 + s * (1.5 - i * 0.1 + r() * 0.35));
      c.strokeStyle = '#6a6a3a';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(L, 0);
      c.stroke();
      for (let j = 0; j < 4; j++)
        for (const g of j < 3 ? [-1, 1] : [-0.6, 0.6, 0]) {
          c.save();
          c.translate(L * (0.28 + j * 0.24), 0);
          c.rotate(g * (0.95 - j * 0.08) + (r() - 0.5) * 0.35);
          blade(c, 56 + r() * 13, 29, shade(tone, r, 4), '#9aa860');
          c.restore();
        }
      c.restore();
    }
  },
  pohutukawa(c, r, bloom) {
    // blunt leathery leaves fanned out round the shoot ends, dark above, some showing pale undersides
    for (let i = 0; i < 26; i++) {
      const f = Math.sqrt((i + 0.3) / 26) * (0.8 + r() * 0.3),
        a = i * GOLD + r() * 0.5,
        x = Math.cos(a) * f * 200,
        y = -255 + Math.sin(a) * f * 200;
      c.strokeStyle = '#4b4a38';
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(x * 0.3, y * 0.6, x, y);
      c.stroke();
      c.save();
      c.translate(x, y);
      const n = 13,
        t = Math.atan2(y + 200, x) * 0.5 - Math.PI / 4 + (r() - 0.5);
      for (let j = 0; j < n; j++) {
        // in pairs down the last of the shoot
        c.save();
        c.rotate(t);
        c.translate(-(n - j) * 3.5, 0);
        c.rotate((j % 2 ? 1 : -1) * (0.25 + ((n - j) / n) * 1.25) + (r() - 0.5) * 0.35);
        blade(c, 38 + r() * 15, 18, shade(r() < 0.1 ? [82, 10, 42] : [88, 14, 20 + r() * 10], r, 4), '#8d9270', 1);
        c.restore();
      }
      for (let j = 0; j < 3; j++) {
        c.save();
        c.rotate(t + (j - 1) * 0.6);
        blade(c, 20, 9, shade([82, 13, 42], r, 5), '#a9ad90', 1);
        c.restore();
      }
      if (bloom && i % 4 !== 1)
        for (let b = 0; b < 3; b++) {
          // brushes of fine red threads, seen from a little to one side
          const bx = (r() - 0.5) * 66,
            by = (r() - 0.5) * 56;
          for (let j = 0; j < 90; j++) {
            const q = r() * TAU,
              l = 17 + r() * 15;
            c.strokeStyle = shade([355, 70, 34 + (by + 28) * -0.1 + r() * 14], r, 5);
            c.lineWidth = 2.4;
            c.beginPath();
            c.moveTo(bx + Math.cos(q) * 4, by + Math.sin(q) * 4);
            c.lineTo(bx + Math.cos(q) * l, by + Math.sin(q) * l * 0.85 - 5);
            c.stroke();
          }
        }
      c.restore();
    }
  },
  planetree(c, r) {
    // broad lobed leaves on long stalks
    for (let i = 0; i < 18; i++) {
      const f = Math.sqrt(i / 18) * (0.85 + r() * 0.25),
        a = i * GOLD,
        x = Math.cos(a) * f * 165,
        y = -245 + Math.sin(a) * f * 175,
        R = 50 + r() * 26,
        t = Math.atan2(y + 200, x) + (r() - 0.5) * 1.4;
      c.strokeStyle = '#7c7a48';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(x * 0.2, y * 0.6, x, y);
      c.stroke();
      c.save();
      c.translate(x, y);
      c.rotate(t);
      c.beginPath();
      c.moveTo(0, 0);
      for (const [q, d] of LOBES) c.lineTo(Math.cos(q) * d * R, Math.sin(q) * d * R);
      c.closePath();
      c.fillStyle = shade([87, 33, 21 + r() * 14], r, 4);
      c.fill();
      c.strokeStyle = '#b4c07a';
      c.lineWidth = 1.6;
      c.globalAlpha = 0.6;
      for (const [q, d] of LOBES)
        if (d > 0.6) {
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(Math.cos(q) * d * R * 0.9, Math.sin(q) * d * R * 0.9);
          c.stroke();
        }
      c.restore();
    }
  },
};

/** two sprays side by side. The clear parts carry the leaves' own average colour, so no dark line shows round a leaf from far off */
function leafPicture(name) {
  const S = 512,
    cv = document.createElement('canvas');
  cv.width = S * 2;
  cv.height = S;
  const c = cv.getContext('2d', { willReadFrequently: true });
  for (const i of [0, 1]) {
    c.save();
    c.beginPath();
    c.rect(i * S + 2, 2, S - 4, S - 4);
    c.clip();
    c.translate(i * S + S / 2, S);
    DRAW[name](c, rand(31 + i * 17), i === 1);
    c.restore();
  }
  const from = c.getImageData(0, 0, S * 2, S).data,
    d = new Uint8Array(from.length),
    mean = [0, 1].map(() => [0, 0, 0, 0]);
  for (let i = 0; i < from.length; i += 4)
    if (from[i + 3] > 200) {
      const m = mean[((i / 4) % (S * 2)) < S ? 0 : 1];
      for (let j = 0; j < 3; j++) m[j] += from[i + j];
      m[3]++;
    }
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S * 2; x++) {
      const a = (y * S * 2 + x) * 4,
        b = ((S - 1 - y) * S * 2 + x) * 4,
        m = mean[x < S ? 0 : 1],
        solid = from[a + 3] > 60;
      for (let j = 0; j < 3; j++) d[b + j] = solid ? from[a + j] : m[j] / m[3];
      d[b + 3] = from[a + 3];
    }
  const t = new T.DataTexture(d, S * 2, S);
  t.colorSpace = T.SRGBColorSpace;
  t.generateMipmaps = true;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/* bark is drawn so that it meets itself at the edges: across, once round the trunk, and up, 2 m */
const BW = 256,
  BH = 512;
function barkPicture(seed, base, draw) {
  const cv = document.createElement('canvas'),
    c = cv.getContext('2d'),
    r = rand(seed);
  cv.width = BW;
  cv.height = BH;
  c.fillStyle = base;
  c.fillRect(0, 0, BW, BH);
  const every = f => {
    for (const dx of [-BW, 0, BW])
      for (const dy of [-BH, 0, BH]) {
        c.save();
        c.translate(dx, dy);
        f();
        c.restore();
      }
  };
  /** a patch with a soft uneven edge */
  const patch = (w, h, fill, n = 14) => {
    const x = r() * BW, y = r() * BH,
      a = r() * TAU, b = r() * TAU,
      at = j => {
        const t = (j / n) * TAU,
          q = 1 + 0.2 * Math.sin(t * 2 + a) + 0.13 * Math.sin(t * 3 + b);
        return [x + Math.cos(t) * w * q, y + Math.sin(t) * h * q];
      };
    c.fillStyle = fill;
    every(() => {
      c.beginPath();
      for (let j = 0; j < n; j++) c.lineTo(...at(j));
      c.fill();
    });
  };
  const crack = (l, w, sway, stroke) => {
    const x = r() * BW, y = r() * BH, k = (r() - 0.5) * sway;
    c.strokeStyle = stroke;
    c.lineWidth = w;
    every(() => {
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + k, y + l / 2, x + k * 0.2, y + l);
      c.stroke();
    });
  };
  draw({ r, patch, crack });
  for (let i = 0; i < 2600; i++) {
    c.fillStyle = r() < 0.5 ? 'rgba(30,26,20,.16)' : 'rgba(225,220,205,.11)';
    c.fillRect(r() * BW, r() * BH, 1 + r() * 2, 1 + r() * 3);
  }
  return wrap(cv, true);
}
const BARK = {
  /** smooth grey, mottled with pale lichen and darker blotches */
  titoki: () =>
    barkPicture(8, '#77756a', ({ r, patch, crack }) => {
      for (let i = 0; i < 120; i++) {
        const w = 5 + r() * r() * 30;
        patch(w, w * (0.5 + r() * 0.5), ['rgba(172,173,156,.5)', 'rgba(160,162,148,.4)', 'rgba(70,69,61,.55)', 'rgba(84,83,70,.5)', 'rgba(190,190,176,.4)'][(r() * 5) | 0]);
      }
      for (let i = 0; i < 90; i++) crack(5 + r() * 14, 1 + r(), 5, 'rgba(52,50,44,.3)');
    }),
  /** dark grey-brown, split into stringy furrows */
  pohutukawa: () =>
    barkPicture(11, '#63564b', ({ r, patch, crack }) => {
      for (let i = 0; i < 40; i++) patch(6 + r() * 18, 14 + r() * 40, r() < 0.5 ? 'rgba(128,116,104,.3)' : 'rgba(64,56,46,.3)');
      for (let i = 0; i < 330; i++) crack(30 + r() * 90, 1.5 + r() * 4, 16, r() < 0.55 ? `rgba(42,36,31,${0.3 + r() * 0.4})` : `rgba(140,129,116,${0.2 + r() * 0.35})`);
    }),
  /** grey-brown, shed in rounded flakes to olive and, here and there, cream */
  planetree: () =>
    barkPicture(5, '#8a7f6e', ({ r, patch }) => {
      for (let i = 0; i < 190; i++) {
        const w = 4 + r() ** 3 * 46,
          u = r();
        patch(w, w * (1 + r() * 0.9), u < 0.06 ? '#bdb69c' : ['#9c927e', '#8c8570', '#786d5d', '#a59d88', '#857f66', '#70665a'][(r() * 6) | 0]);
      }
    }),
};

/** materials for them. leafy makes the live view's leaf material from a picture */
export function aklTreeMats(M, std, leafy) {
  for (const k of AKL_TREES) {
    M['leaf_' + k] = leafy(leafPicture(k), true);
    M['bark_' + k] = std({ map: BARK[k](), color: new T.Color(...KIND[k].bark), vertexColors: true });
  }
}

/* ---- the same trees with every leaf modelled, for path-traced pictures ---- */

const OVAL = [
  [0, 1, 2],
  [1, 3, 2],
  [2, 3, 4],
  [3, 5, 4],
];
class Leaves {
  constructor(r) {
    Object.assign(this, { r, pos: [], nor: [], col: [], ix: [] });
  }
  /** one leaf: its corners, and its triangles by corner. Corners are shared, which halves the memory leaves need */
  blade(P, tris, n, col) {
    const b = this.pos.length / 3,
      N = P.map(() => V());
    for (const [i, j, k] of tris) {
      const m = P[j].clone().sub(P[i]).cross(P[k].clone().sub(P[i]));
      if (m.dot(n) < 0) m.negate();
      for (const q of [i, j, k]) {
        N[q].add(m);
        this.ix.push(b + q);
      }
    }
    P.forEach((v, i) => {
      const m = N[i].lengthSq() > 0 ? N[i].normalize() : n;
      this.pos.push(v.x, v.y, v.z);
      this.nor.push(m.x, m.y, m.z);
      this.col.push(...col, 1);
    });
  }
  tri(a, b, c, n, col) {
    this.blade([a, b, c], [[0, 1, 2]], n, col);
  }
  tint([R, G, B], spread = 0.25) {
    const q = 1 - spread + this.r() * spread * 2,
      y = this.r() * 0.18;
    return [R * q * (1 + y), G * q, B * q * (1 - y)];
  }
  /** a leaf with rounded sides, cupped a little. point: 0 blunt, 1 pointed */
  oval(at, dir, up, l, w, col, point = 0) {
    const d = dir.clone().normalize(),
      s = V().crossVectors(d, up).normalize(),
      n = V().crossVectors(s, d),
      q = (t, x, h) => at.clone().addScaledVector(d, l * t).addScaledVector(s, w * x).addScaledVector(n, l * h),
      far = point ? 0.3 : 0.4,
      a = q(0.34, 0.5, 0.03), b = q(0.34, -0.5, 0.03),
      e = q(0.76, far, 0), f = q(0.76, -far, 0),
      tip = q(1, 0, -0.07);
    this.blade([at, a, b, e, f, tip], OVAL, n, col);
  }
  /** a thin sliver */
  thread(at, dir, l, w, col) {
    const s = V().crossVectors(dir, UP).normalize();
    this.tri(at.clone().addScaledVector(s, w), at.clone().addScaledVector(s, -w), at.clone().addScaledVector(dir, l), UP, col);
  }
  lobed(at, dir, up, l, col) {
    const d = dir.clone().normalize(),
      s = V().crossVectors(d, up).normalize(),
      n = V().crossVectors(s, d),
      P = LOBES.map(([q, e]) =>
        at.clone().addScaledVector(d, Math.cos(q) * e * l).addScaledVector(s, Math.sin(q) * e * l).addScaledVector(n, -e * e * l * 0.16),
      );
    this.blade([at, ...P], P.slice(1).map((_, i) => [0, i + 1, i + 2]), n, col);
  }
}
/** a direction leaning away from d by about e radians, at angle a round it */
function lean(d, a, e) {
  const x = Math.abs(d.y) < 0.9 ? V().crossVectors(d, UP).normalize() : V(1, 0, 0),
    y = V().crossVectors(d, x);
  return d.clone().multiplyScalar(Math.cos(e)).addScaledVector(x, Math.cos(a) * Math.sin(e)).addScaledVector(y, Math.sin(a) * Math.sin(e));
}
const LEAF = {
  titoki(L, p, d, r) {
    // some four pairs of broad glossy leaflets and one at the end, hanging
    for (let i = 0; i < 5; i++) {
      const v = lean(d, i * GOLD + r(), 0.45 + r() * 0.8),
        l = 0.2 + r() * 0.1,
        at = p.clone().addScaledVector(d, -i * 0.04),
        young = r() < 0.06,
        col = L.tint(young ? [0.17, 0.2, 0.045] : [0.066, 0.112, 0.026], 0.34);
      for (let j = 0; j < 4; j++) {
        v.y -= 0.14;
        v.normalize();
        at.addScaledVector(v, l / 4);
        const s = V().crossVectors(v, UP).normalize();
        for (const g of j < 3 ? [-1, 1] : [-0.7, 0.7, 0]) {
          const w = v.clone().multiplyScalar(0.75).addScaledVector(s, g);
          w.y -= 0.25 + r() * 0.35;
          L.oval(at, w, V((r() - 0.5) * 0.6, 1, (r() - 0.5) * 0.6), 0.09 + r() * 0.03, 0.038 + r() * 0.008, col, 1);
        }
      }
    }
  },
  pohutukawa(L, p, d, r) {
    // blunt leathery leaves in pairs, close together at the shoot ends and held up, dark above and pale below
    const bloom = inBloom(p);
    for (let t = 0; t < 4; t++) {
      const v = lean(d, t * 1.7 + r(), t ? 0.5 + r() * 0.6 : 0.1);
      v.y += 0.35;
      v.normalize();
      const end = p.clone().addScaledVector(v, 0.1 + r() * 0.13);
      for (let j = 0; j < 12; j++) {
        const pair = j >> 1,
          young = pair < 1,
          at = end.clone().addScaledVector(v, -pair * 0.021),
          w = lean(v, (j % 2) * Math.PI + pair * 1.571 + r() * 0.5, young ? 0.35 : 0.6 + pair * 0.11 + r() * 0.25),
          u = r();
        L.oval(
          at,
          w,
          v,
          (young ? 0.048 : 0.078) + r() * 0.024,
          young ? 0.022 : 0.037 + r() * 0.009,
          L.tint(young ? [0.25, 0.29, 0.17] : u < 0.14 ? [0.3, 0.32, 0.22] : [0.058, 0.082, 0.034], 0.22),
        );
      }
      if (bloom && r() < 0.65)
        for (let b = 0; b < 3; b++) {
          const at = end.clone().addScaledVector(lean(v, b * 2.1 + r(), 1), 0.045).addScaledVector(v, 0.02),
            col = L.tint([0.46, 0.014, 0.022], 0.2);
          for (let j = 0; j < 30; j++) {
            const w = lean(v, j * GOLD, 0.1 + Math.sqrt(j / 30) * 1.35);
            L.thread(at, w, 0.04 + r() * 0.012, 0.0038, col);
          }
        }
    }
  },
  planetree(L, p, d, r) {
    for (let i = 0; i < 8; i++) {
      const v = lean(d, i * GOLD + r(), 0.5 + r() * 0.9),
        at = p.clone().addScaledVector(d, -i * 0.045).addScaledVector(v, 0.06 + r() * 0.07);
      v.y -= 0.35 + r() * 0.4;
      L.lobed(at, v, V((r() - 0.5) * 0.9, 1, (r() - 0.5) * 0.9), 0.085 + r() * 0.055, L.tint([0.115, 0.19, 0.042], 0.28));
    }
    if (r() < 0.03) {
      // a seed ball on a thread
      const at = p.clone().add(V(0, -0.1 - r() * 0.06, 0));
      L.thread(at, UP, 0.14, 0.002, [0.13, 0.1, 0.04]);
      for (let j = 0; j < 30; j++) L.thread(at, lean(UP, j * GOLD, Math.acos(1 - (j + 0.5) / 15)), 0.016, 0.006, [0.15, 0.11, 0.045]);
    }
  },
};
export function aklTree(name, seed) {
  const k = KIND[name],
    N = skeleton(k, k.seed + seed - 1),
    r = rand(seed * 977 + 13),
    L = new Leaves(r);
  for (const { p, d } of shoots(N)) {
    LEAF[name](L, p, d, r);
    for (let i = 0; i < k.sprigs; i++) {
      const v = lean(d, i * GOLD + r() * 2, 0.7 + r() * 0.8);
      LEAF[name](L, p.clone().addScaledVector(v, 0.16 + r() * 0.24), v, r);
    }
  }
  return { b: wood(N, 0, () => 1), l: geometry({ pos: L.pos, nor: L.nor, col: L.col, ix: L.ix, size: 4 }) };
}

/* ---- the palm ---- */

/** nīkau: close-ringed trunk, smooth green bulge below the fronds, stiff fronds held up in the middle and older ones arching out level, and brown remains hanging below */
export function nikau(lo) {
  const B = new Bld(),
    H = 3.7,
    r = rand(77),
    rings = lo ? 2 : 48,
    c = new T.Color(),
    tint = (a, b, t) => '#' + c.set(a).lerp(new T.Color(b), t).getHexString(),
    lean = y => 0.05 * (y / H) ** 2;
  let y = 0;
  for (let i = 0; i < rings; i++) {
    const h = ((H - y) / (rings - i)) * (i < rings - 1 && !lo ? 0.8 + r() * 0.4 : 1),
      q = y / H,
      R = 0.095 + 0.03 * (1 - q) ** 3,
      green = Math.max(0, (q - 0.84) / 0.16) * 0.8,
      base = tint(tint('#665d4e', '#837967', r()), '#66703f', green);
    B.tube([lean(y), y, 0], [lean(y + h), y + h, 0], R, base, lo ? 6 : 8, R);
    if (!lo) B.tube([lean(y + h), y + h * 0.9, 0], [lean(y + h), y + h, 0], R * 1.01, tint('#585040', '#4f5a33', green), 8, R * 1.01);
    y += h;
  }
  // the smooth green bulge, widest low down
  const bulge = [0.105, 0.138, 0.157, 0.162, 0.156, 0.144, 0.128, 0.114, 0.104],
    parts = lo ? 2 : bulge.length - 1;
  for (let i = 0; i < parts; i++) {
    const k = (bulge.length - 1) / parts,
      a = i * k,
      b = a + k;
    B.tube([0.05, H + a * 0.105, 0], [0.05, H + b * 0.105, 0], bulge[a], tint('#4f5a30', '#5b6436', r()), lo ? 6 : 12, bulge[b]);
  }
  const pos = [], nor = [], col = [], top = H + 0.72, N = 15, K = lo ? 12 : 30;
  const tri = (a, b, d, n) => {
    for (const p of [a, b, d]) {
      pos.push(p.x + 0.05, p.y, p.z);
      nor.push(n.x, n.y, n.z);
      col.push(c.r, c.g, c.b);
    }
  };
  for (let f = 0; f < N; f++) {
    const az = f * GOLD,
      age = f / (N - 1), // the oldest lean out furthest
      out = V(Math.sin(az), 0, Math.cos(az)),
      side = V(Math.cos(az), 0, -Math.sin(az)),
      L = (2.2 + r() * 0.35) * (1 + age * 0.12),
      rise = 1.47 - age * 0.98 - r() * 0.06,
      bend = 0.09 + age * 0.19, // the outer half of an old frond tips over
      at = t => out.clone().multiplyScalar((Math.cos(rise) * t + 0.16 * (1 - age) * t ** 3) * L).add(V(0, top + (Math.sin(rise) * t - bend * t ** 2.2) * L, 0)),
      hue = c.set('#333f27').lerp(new T.Color(age > 0.7 ? '#4a4f2c' : '#3b4c2b'), r() * 0.8).clone();
    let q = at(0);
    for (let i = 1; i <= (lo ? 3 : 8); i++) {
      const e = at(i / (lo ? 3 : 8));
      B.tube([q.x + 0.05, q.y, q.z], [e.x + 0.05, e.y, e.z], 0.025 * (1.15 - i / (lo ? 3 : 8)), '#737b48', lo ? 3 : 5);
      q = e;
    }
    for (let i = 0; i < K; i++) {
      const t = 0.14 + (0.86 * (i + 0.5)) / K,
        a = at(t),
        d = at(Math.min(1, t + 0.02)).sub(at(t - 0.02)).normalize(),
        up = V().crossVectors(side, d).normalize(),
        w = lo ? 0.11 : 0.042 + age * 0.008;
      if (up.y < 0) up.negate();
      for (const g of [-1, 1]) {
        const l = (0.34 + 0.52 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.18))) * (1 - age * 0.15 + r() * (0.14 + age * 0.2)),
          v = d.clone().multiplyScalar(0.85 + t * 0.5).addScaledVector(side, g * (0.72 + (r() - 0.5) * age * 0.3)).addScaledVector(up, 0.34 - age * 0.24).normalize(),
          m = a.clone().addScaledVector(v, l * 0.6).add(V(0, -l * age * 0.05, 0)),
          e = a.clone().addScaledVector(v, l * (1 - age * 0.06)).add(V(0, -l * (0.08 + age * (0.16 + r() * 0.2)), 0)),
          s = d.clone().addScaledVector(v, -d.dot(v)).normalize(),
          n = V().crossVectors(v, s).normalize(),
          q = 0.84 + r() * 0.32;
        if (n.dot(up) < 0) n.negate();
        n.multiplyScalar(0.6).addScaledVector(UP, 0.45).addScaledVector(out, 0.2).normalize();
        const A = a.clone().addScaledVector(s, -w * 0.4), D = a.clone().addScaledVector(s, w * 0.4),
          E = m.clone().addScaledVector(s, -w / 2), F = m.clone().addScaledVector(s, w / 2);
        c.copy(hue).multiplyScalar(q);
        tri(A, D, F, n);
        tri(A, F, E, n);
        if (age > 0.72 && r() < 0.6) c.set('#75664a').multiplyScalar(q); // old fronds brown from the tips
        tri(E, F, e, n);
      }
    }
  }
  if (!lo) {
    // below the bulge: old flower stalks hanging brown, and one bunch of dark red fruit
    const spray = (a0, n, wide, long, hues, thick) => {
      for (let i = 0; i < n; i++) {
        const a = a0 + (r() - 0.5) * wide,
          l = long * (0.7 + r() * 0.6),
          o = 0.12 + l * (0.25 + r() * 0.25),
          P = [[0.095, 0], [o * 0.7, -l * 0.3], [o, -l]].map(([x, h]) => [0.05 + Math.sin(a) * x, H - 0.03 + h, Math.cos(a) * x]),
          hue = hues[(r() * hues.length) | 0];
        B.tube(P[0], P[1], thick, hue, 3);
        B.tube(P[1], P[2], thick * 0.8, hue, 3);
      }
    };
    spray(0.6, 16, 1.5, 0.42, ['#5a4030', '#6b5140', '#4c382b'], 0.01);
    spray(3.9, 14, 1.3, 0.34, ['#6b5140', '#5a4030', '#7d6a52'], 0.01);
    spray(2.3, 11, 0.7, 0.3, ['#5e2422', '#54261f', '#6b2f28'], 0.014);
  }
  return [{ g: B.geo(), m: 'plain' }, { g: geometry({ pos, nor, col }), m: 'foliage' }];
}
