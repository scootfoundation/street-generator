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
 * fork: height where the trunk divides. at, size: middle and half-size of the crown. lumps: how far the crown breaks into clumps.
 * trunk: radius at chest height. card, cards: size and number of leafy sprays in the live view. sprigs: side shoots on each shoot in a finished picture. All in metres, for a street tree some 20 years old.
 */
const KIND = {
  titoki: {
    seed: 4,
    fork: 2.3,
    at: 5,
    size: [2.5, 2.3],
    lumps: 0.33,
    trunk: 0.13,
    points: 760,
    card: 0.74,
    cards: 2700,
    sprigs: 3,
    droop: 0.5,
    bark: [0.72, 0.7, 0.66],
  },
  pohutukawa: {
    seed: 9,
    fork: 1.9,
    at: 4.9,
    size: [2.75, 2.2],
    lumps: 0.36,
    trunk: 0.16,
    points: 720,
    card: 0.62,
    cards: 3000,
    sprigs: 2,
    droop: -0.25,
    bark: [1, 0.96, 0.9],
  },
  planetree: {
    seed: 3,
    fork: 3.7,
    at: 7.5,
    size: [3.1, 3.5],
    lumps: 0.3,
    trunk: 0.17,
    points: 800,
    card: 0.86,
    cards: 2800,
    sprigs: 4,
    droop: 0.3,
    bark: [0.82, 0.82, 0.78],
  },
};
export const AKL_TREES = Object.keys(KIND);

/** the skeleton: points, each with its parent, radius and how much hangs off it */
function skeleton(k, seed) {
  const r = rand(seed * 7919 + 5),
    [W, H] = k.size,
    lobes = [
      [0, k.at, 0, 0.6],
      [0.15, k.at + H * 0.62, 0.1, 0.4],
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
    if (p.y > k.fork + 0.55) points.push(p);
  }
  const N = [],
    add = (p, up) => N.push({ p, up, kids: [], r: 0, n: 0 }) - 1,
    step = 0.27;
  let last = add(V(0, -0.05, 0), -1);
  for (let y = 0.25; y < k.fork; y += 0.3)
    last = add(V(Math.sin(y * 1.3 + seed) * 0.05 * y, y, Math.cos(y * 1.1 + seed * 2) * 0.045 * y), last);
  // every point pulls the nearest branch towards it, and is used up when a branch arrives
  let open = points.map(p => ({ p, at: 0, d: 1e9 })),
    from = 0;
  for (let turn = 0; turn < 70 && open.length; turn++) {
    const pull = new Map(),
      end = N.length;
    for (const o of open) {
      for (let i = from; i < end; i++) {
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
      v.normalize().addScaledVector(was, 0.55).add(V((r() - 0.5) * 0.35, 0.06 + (r() - 0.5) * 0.3, (r() - 0.5) * 0.35));
      const j = add(N[i].p.clone().addScaledVector(v.normalize(), step), i);
      N[i].kids.push(j);
    }
    open = open.filter(o => {
      for (let i = from; i < N.length; i++) if (o.p.distanceToSquared(N[i].p) < 0.1) return false;
      return true;
    });
  }
  for (let i = 1; i < N.length; i++) if (!N[N[i].up].kids.includes(i)) N[N[i].up].kids.push(i);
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
  return N;
}

/** limbs as tapering tubes, thickest first so that a shortened list keeps the trunk and main limbs. least: leave out anything thinner */
function wood(N, least) {
  const pos = [], nor = [], uv = [], ix = [], runs = [];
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
    let side = V(1, 0, 0), b = pos.length / 3, long = 0, rows = 0;
    for (let q = 0; q < run.length; q++) {
      const n = N[run[q]],
        d = N[run[Math.min(q + 1, run.length - 1)]].p.clone().sub(N[run[Math.max(q - 1, 0)]].p).normalize(),
        a = side.clone().addScaledVector(d, -side.dot(d));
      if (a.lengthSq() < 1e-4) a.set(d.y, -d.x, 0);
      side = a.normalize();
      const c = V().crossVectors(d, side),
        rad = q || run[0] === 0 ? n.r : Math.min(n.r, w * 1.15);
      if (q) long += n.p.distanceTo(N[run[q - 1]].p);
      for (let j = 0; j <= sides; j++) {
        const t = (j / sides) * TAU,
          m = side.clone().multiplyScalar(Math.cos(t)).addScaledVector(c, Math.sin(t));
        pos.push(n.p.x + m.x * rad, n.p.y + m.y * rad, n.p.z + m.z * rad);
        nor.push(m.x, m.y, m.z);
        uv.push(j / sides, long * 0.5);
      }
      rows++;
      if (q && n.r < least) break;
    }
    for (let q = 0; q < rows - 1; q++)
      for (let j = 0; j < sides; j++) {
        const a = b + q * (sides + 1) + j,
          c = a + sides + 1;
        ix.push(a, a + 1, c, a + 1, c + 1, c);
      }
  }
  return geometry({ pos, nor, uv, ix });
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
  N.filter(q => q.up >= 0 && q.n <= 3 && Math.sin(q.p.x * 5.1 + q.p.y * 2.3) + Math.sin(q.p.z * 4.7 - q.p.y * 3.1) > -0.85).map(q => ({ p: q.p, d: q.p.clone().sub(N[q.up].p).normalize() }));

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

/** pōhutukawa flower in clumps, a branch here and there ahead of the rest */
const inBloom = p => Math.sin(p.x * 4.3 + 1) + Math.sin(p.z * 4.7) + Math.sin(p.y * 3.9) > 1.55;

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
    for (owed += each; owed >= 1; owed--) {
      const a = r() * TAU,
        v = d.clone().multiplyScalar(0.55).add(V(Math.cos(a) * 0.85, 0.25 - k.droop * r() * 1.3, Math.sin(a) * 0.85)).normalize(),
        s = V().crossVectors(v, UP).applyAxisAngle(v, (r() - 0.5) * 2.2).normalize(),
        out = p.clone().sub(V(0, k.at - 0.8, 0)).normalize(),
        size = k.card * (0.72 + r() * 0.5),
        flat = V().crossVectors(s, v),
        n = out.multiplyScalar(0.72).addScaledVector(UP, 0.3).addScaledVector(flat, flat.y < 0 ? -0.34 : 0.34).normalize(),
        bloom = name === 'pohutukawa' && inBloom(p) && r() < 0.6,
        u = name === 'pohutukawa' ? (bloom ? 0.5 : 0) : r() < 0.5 ? 0 : 0.5,
        turn = r() < 0.5,
        b = pos.length / 3,
        base = p.clone().addScaledVector(v, -size * 0.12);
      for (const [x, y] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) {
        const q = base.clone().addScaledVector(s, x * size).addScaledVector(v, y * size),
          o = 0.5 + 0.54 * lit(q) * (0.85 + r() * 0.15);
        pos.push(q.x, q.y, q.z);
        nor.push(n.x, n.y, n.z);
        uv.push(u + ((turn ? -x : x) + 0.5) * 0.5, y);
        col.push(o, o, o);
      }
      ix.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  return { b: wood(N, 0.011), l: geometry({ pos, nor, uv, col, ix }), leaf: name, bark: 'bark_' + name, fine: 1 };
}

/** adds the three leafy trees to the loaded ones */
export function aklTrees(trees) {
  for (const k of AKL_TREES) trees[k] ||= liveTree(k);
}

/* ---- pictures of leaves and bark ---- */

const shade = ([h, s, l], r, d = 7) => `hsl(${h + (r() - 0.5) * 12},${s + (r() - 0.5) * 8}%,${l + (r() - 0.5) * d * 2}%)`;

/** one leaf drawn from its stalk along +x, folded along the middle */
function blade(c, l, w, fill, rib) {
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(l * 0.2, s * w * 0.75, l * 0.7, s * w * 0.62, l, 0);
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
  [-2.5, 0.3],
  [-1.75, 0.62],
  [-1.3, 0.42],
  [-0.85, 0.9],
  [-0.42, 0.5],
  [0, 1],
  [0.42, 0.5],
  [0.85, 0.9],
  [1.3, 0.42],
  [1.75, 0.62],
  [2.5, 0.3],
];

const DRAW = {
  titoki(c, r) {
    // leaves like feathers: pairs of glossy leaflets along a stalk, hanging a little
    for (let i = 0; i < 10; i++) {
      const y = -60 - i * 33,
        s = i % 2 ? 1 : -1,
        a = -Math.PI / 2 + s * (1.3 - i * 0.12 + r() * 0.3);
      c.save();
      c.translate(r() * 10 - 5, y);
      c.rotate(i > 8 ? -Math.PI / 2 : a);
      const L = 165 + r() * 40,
        tone = [86, 33, 24 + r() * 12];
      c.strokeStyle = '#6a6a3a';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(L, 0);
      c.stroke();
      for (let j = 0; j < 5; j++)
        for (const g of [-1, 1]) {
          c.save();
          c.translate(L * (0.22 + j * 0.19), 0);
          c.rotate(g * (0.95 - j * 0.1) + (r() - 0.5) * 0.25);
          blade(c, 78 - Math.abs(j - 2) * 6, 31, shade(tone, r, 4), '#9aa860');
          c.restore();
        }
      c.restore();
    }
  },
  pohutukawa(c, r, bloom) {
    // stiff oval leaves in rosettes at the shoot ends, grey-green with pale undersides
    for (let i = 0; i < 19; i++) {
      const f = Math.sqrt(i / 19),
        a = i * GOLD,
        x = Math.cos(a) * f * 175,
        y = -250 + Math.sin(a) * f * 190;
      c.strokeStyle = '#77705c';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(x * 0.3, y * 0.6, x, y);
      c.stroke();
      c.save();
      c.translate(x, y);
      const n = 9,
        t = r() * 6;
      for (let j = 0; j < n; j++) {
        c.save();
        c.rotate(t + (j / n) * TAU + (r() - 0.5) * 0.5);
        blade(c, 62 + r() * 24, 30, shade(r() < 0.16 ? [85, 11, 44] : [95, 17, 23], r, 6), '#b9bd98');
        c.restore();
      }
      for (let j = 0; j < 4; j++) {
        c.save();
        c.rotate(t + j * 1.6);
        blade(c, 30, 15, shade([84, 15, 46], r, 5), '#cfd0b4');
        c.restore();
      }
      if (bloom && i % 3 !== 1)
        for (let j = 0; j < 130; j++) {
          const q = r() * TAU,
            l = 26 + r() * 30;
          c.strokeStyle = shade([354, 76, 42], r, 9);
          c.lineWidth = 2.6;
          c.beginPath();
          c.moveTo(Math.cos(q) * 5, Math.sin(q) * 5);
          c.lineTo(Math.cos(q) * l, Math.sin(q) * l);
          c.stroke();
        }
      c.restore();
    }
  },
  planetree(c, r) {
    // broad lobed leaves on long stalks
    for (let i = 0; i < 15; i++) {
      const f = Math.sqrt(i / 15),
        a = i * GOLD,
        x = Math.cos(a) * f * 165,
        y = -245 + Math.sin(a) * f * 175,
        R = 62 + r() * 24,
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
      c.fillStyle = shade([88, 33, 30], r, 6);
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

/** plane bark: grey-brown, shed in plates to cream and olive */
function planeBark() {
  const cv = document.createElement('canvas'),
    r = rand(5);
  cv.width = 256;
  cv.height = 512;
  const c = cv.getContext('2d');
  c.fillStyle = '#85796a';
  c.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 150; i++) {
    const x = r() * 256,
      y = r() * 512,
      w = 7 + r() * 22,
      h = w * (1 + r() * 1.3),
      bits = Array.from({ length: 9 }, () => 0.7 + r() * 0.5);
    c.fillStyle = ['#a89f8d', '#8f8672', '#776b5b', '#b9b097', '#918d72', '#6d6254'][(r() * 6) | 0];
    for (const dx of [-256, 0, 256])
      for (const dy of [-512, 0, 512]) {
        c.beginPath();
        bits.forEach((b, j) => c.lineTo(x + dx + Math.cos((j / 9) * TAU) * w * b, y + dy + Math.sin((j / 9) * TAU) * h * b));
        c.fill();
      }
  }
  for (let i = 0; i < 2600; i++) {
    c.fillStyle = r() < 0.5 ? 'rgba(40,32,24,.16)' : 'rgba(225,215,195,.12)';
    c.fillRect(r() * 256, r() * 512, 1 + r() * 2, 2 + r() * 6);
  }
  return wrap(cv, true);
}

/** grey bark in long broken ridges, with patches of pale lichen */
function ridgedBark() {
  const cv = document.createElement('canvas'),
    r = rand(8);
  cv.width = 256;
  cv.height = 512;
  const c = cv.getContext('2d');
  c.fillStyle = '#8c857a';
  c.fillRect(0, 0, 256, 512);
  const wrapped = f => {
    for (const dx of [-256, 0, 256])
      for (const dy of [-512, 0, 512]) {
        c.save();
        c.translate(dx, dy);
        f();
        c.restore();
      }
  };
  for (let i = 0; i < 34; i++) {
    const x = r() * 256, y = r() * 512, w = 6 + r() * 20, h = w * (0.8 + r());
    c.fillStyle = r() < 0.5 ? 'rgba(176,178,164,.28)' : 'rgba(112,110,88,.22)';
    wrapped(() => {
      c.beginPath();
      c.ellipse(x, y, w, h, 0, 0, TAU);
      c.fill();
    });
  }
  for (let i = 0; i < 520; i++) {
    const x = r() * 256, y = r() * 512, l = 18 + r() * 60, k = (r() - 0.5) * 9;
    c.strokeStyle = r() < 0.6 ? `rgba(58,50,42,${0.2 + r() * 0.35})` : `rgba(190,182,168,${0.15 + r() * 0.25})`;
    c.lineWidth = 1 + r() * 2.6;
    wrapped(() => {
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + k, y + l / 2, x + k * 0.3, y + l);
      c.stroke();
    });
  }
  return wrap(cv, true);
}

/** materials for them. leafy makes the live view's leaf material from a picture */
export function aklTreeMats(M, std, leafy) {
  const ridged = ridgedBark();
  for (const k of AKL_TREES) {
    M['leaf_' + k] = leafy(leafPicture(k), true);
    M['bark_' + k] = std({ map: k === 'planetree' ? planeBark() : ridged, color: new T.Color(...KIND[k].bark) });
  }
}

/* ---- the same trees with every leaf modelled, for path-traced pictures ---- */

class Leaves {
  constructor(r) {
    Object.assign(this, { r, pos: [], nor: [], col: [] });
  }
  tri(a, b, c, n, col) {
    const m = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    if (m.dot(n) < 0) m.negate();
    for (const v of [a, b, c]) {
      this.pos.push(v.x, v.y, v.z);
      this.nor.push(m.x, m.y, m.z);
      this.col.push(...col, 1);
    }
  }
  tint([R, G, B], spread = 0.25) {
    const q = 1 - spread + this.r() * spread * 2,
      y = this.r() * 0.18;
    return [R * q * (1 + y), G * q, B * q * (1 - y)];
  }
  /** a pointed oval folded along its rib */
  oval(at, dir, up, l, w, col) {
    const d = dir.clone().normalize(),
      s = V().crossVectors(d, up).normalize(),
      n = V().crossVectors(s, d),
      tip = at.clone().addScaledVector(d, l).addScaledVector(n, -l * 0.08),
      mid = at.clone().addScaledVector(d, l * 0.5).addScaledVector(n, w * 0.12),
      a = mid.clone().addScaledVector(s, w / 2),
      b = mid.clone().addScaledVector(s, -w / 2);
    this.tri(at, a, tip, n, col);
    this.tri(at, tip, b, n, col);
  }
  lobed(at, dir, up, l, col) {
    const d = dir.clone().normalize(),
      s = V().crossVectors(d, up).normalize(),
      n = V().crossVectors(s, d),
      P = LOBES.map(([q, e]) =>
        at.clone().addScaledVector(d, Math.cos(q) * e * l).addScaledVector(s, Math.sin(q) * e * l).addScaledVector(n, -e * e * l * 0.16),
      );
    for (let i = 0; i + 1 < P.length; i++) this.tri(at, P[i], P[i + 1], n, col);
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
    for (let i = 0; i < 6; i++) {
      const v = lean(d, i * GOLD + r(), 0.5 + r() * 0.8),
        l = 0.2 + r() * 0.1,
        at = p.clone().addScaledVector(d, -i * 0.05),
        col = L.tint([0.06, 0.115, 0.022], 0.3);
      for (let j = 0; j < 5; j++) {
        v.y -= 0.1;
        v.normalize();
        at.addScaledVector(v, l / 5);
        const s = V().crossVectors(v, UP).normalize();
        for (const g of [-1, 1]) {
          const w = v.clone().multiplyScalar(0.6).addScaledVector(s, g);
          w.y -= 0.25 + r() * 0.3;
          L.oval(at, w, V((r() - 0.5) * 0.5, 1, (r() - 0.5) * 0.5), 0.092 + r() * 0.035, 0.041, col);
        }
      }
    }
  },
  pohutukawa(L, p, d, r) {
    const bloom = inBloom(p);
    for (let t = 0; t < 4; t++) {
      const v = lean(d, t * 1.7 + r(), t ? 0.5 + r() * 0.6 : 0.1);
      v.y += 0.3;
      v.normalize();
      const end = p.clone().addScaledVector(v, 0.12 + r() * 0.12);
      for (let j = 0; j < 12; j++) {
        const at = end.clone().addScaledVector(v, -(j >> 2) * 0.045),
          young = j < 4,
          w = lean(v, j * 1.571 + (j >> 2) * 0.8, young ? 0.5 : 1.15 + r() * 0.3);
        L.oval(
          at,
          w,
          v.clone().add(V(0, 0.2, 0)),
          (young ? 0.05 : 0.08) + r() * 0.025,
          young ? 0.022 : 0.04,
          L.tint(young ? [0.19, 0.22, 0.12] : r() < 0.2 ? [0.2, 0.22, 0.15] : [0.06, 0.088, 0.032]),
        );
      }
      if (bloom && r() < 0.5)
        for (let j = 0; j < 44; j++) {
          const w = lean(v, j * GOLD, 0.2 + Math.sqrt(j / 44) * 1.3);
          L.oval(end, w, UP, 0.045 + r() * 0.02, 0.0035, L.tint([0.42, 0.012, 0.022]));
        }
    }
  },
  planetree(L, p, d, r) {
    for (let i = 0; i < 7; i++) {
      const v = lean(d, i * GOLD + r(), 0.5 + r() * 0.9),
        at = p.clone().addScaledVector(d, -i * 0.045).addScaledVector(v, 0.07 + r() * 0.05);
      v.y -= 0.35 + r() * 0.4;
      L.lobed(at, v, V((r() - 0.5) * 0.9, 1, (r() - 0.5) * 0.9), 0.085 + r() * 0.05, L.tint([0.095, 0.165, 0.036]));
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
  return { b: wood(N, 0), l: geometry({ pos: L.pos, nor: L.nor, col: L.col, size: 4 }) };
}

/* ---- the palm ---- */

/** nīkau: close-ringed trunk, smooth green bulge below the fronds, and stiff fronds held up like a shuttlecock */
export function nikau(lo) {
  const B = new Bld(),
    H = 3.7,
    rings = lo ? 1 : 30;
  for (let i = 0; i < rings; i++) {
    const y = (i * H) / rings,
      h = H / rings,
      r = 0.115 + 0.035 * (1 - y / H) ** 3;
    B.tube([0, y, 0], [0, y + h * (lo ? 1 : 0.8), 0], r, y > H * 0.6 ? '#66704a' : '#75756a', lo ? 6 : 10, r);
    if (!lo) B.tube([0, y + h * 0.8, 0], [0, y + h, 0], r * 1.035, '#8f8a77', 10, r * 1.035);
  }
  for (const [a, b, p, q] of [
    [0, 0.12, 0.12, 0.19],
    [0.12, 0.45, 0.19, 0.17],
    [0.45, 0.85, 0.17, 0.1],
  ])
    B.tube([0, H + a, 0], [0, H + b, 0], p, '#56683a', lo ? 6 : 12, q);
  const pos = [], nor = [], col = [], c = new T.Color(), r = rand(77), top = H + 0.75, N = 13, K = lo ? 12 : 44;
  const tri = (a, b, d, n) => {
    for (const p of [a, b, d]) {
      pos.push(p.x, p.y, p.z);
      nor.push(n.x, n.y, n.z);
      col.push(c.r, c.g, c.b);
    }
  };
  for (let f = 0; f < N; f++) {
    const az = f * GOLD,
      age = f / (N - 1), // the oldest lean out furthest
      out = V(Math.sin(az), 0, Math.cos(az)),
      side = V(Math.cos(az), 0, -Math.sin(az)),
      L = 2.25 + r() * 0.35,
      rise = 1.46 - age * 0.44,
      at = t => out.clone().multiplyScalar((Math.cos(rise) * t + 0.26 * t * t * t) * L).add(V(0, top + (Math.sin(rise) * t - 0.13 * t * t * t) * L, 0));
    let q = at(0);
    for (let i = 1; i <= (lo ? 3 : 8); i++) {
      const e = at(i / (lo ? 3 : 8));
      B.tube(q, e, 0.026 * (1.15 - i / (lo ? 3 : 8)), '#76804a', lo ? 3 : 5);
      q = e;
    }
    for (let i = 0; i < K; i++) {
      const t = 0.14 + (0.86 * (i + 0.5)) / K,
        a = at(t),
        d = at(Math.min(1, t + 0.02)).sub(at(t - 0.02)).normalize(),
        up = V().crossVectors(side, d).normalize(),
        l = (0.34 + 0.52 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.18))) * (0.92 + r() * 0.16),
        w = lo ? 0.11 : 0.036;
      if (up.dot(out) > 0) up.negate();
      for (const g of [-1, 1]) {
        const v = d.clone().multiplyScalar(0.85 + t * 0.5).addScaledVector(side, g * 0.72).addScaledVector(up, 0.34).normalize(),
          m = a.clone().addScaledVector(v, l * 0.55),
          e = a.clone().addScaledVector(v, l).add(V(0, -l * 0.13, 0)),
          s = d.clone().addScaledVector(v, -d.dot(v)).normalize(),
          n = V().crossVectors(v, s).normalize();
        if (n.dot(up) < 0) n.negate();
        n.multiplyScalar(0.6).addScaledVector(UP, 0.45).addScaledVector(out, 0.2).normalize();
        const old = r() < age * 0.16;
        c.set(old ? '#8b7d45' : ['#33472a', '#3b5029', '#2d4028', '#44562c'][(r() * 4) | 0]);
        const A = a.clone().addScaledVector(s, -w * 0.4), D = a.clone().addScaledVector(s, w * 0.4),
          E = m.clone().addScaledVector(s, -w / 2), F = m.clone().addScaledVector(s, w / 2);
        tri(A, D, F, n);
        tri(A, F, E, n);
        tri(E, F, e, n);
      }
    }
  }
  if (!lo)
    for (let i = 0; i < 46; i++) { // flower stalks, just under the green bulge
      const a = -0.9 + (i / 45) * 1.8 + (i % 2) * 2.6,
        p = [Math.sin(a) * 0.12, H - 0.03, Math.cos(a) * 0.12],
        l = 0.26 + r() * 0.16,
        e = [Math.sin(a) * (0.12 + l * 0.7), H - 0.05 - l * (0.35 + r() * 0.6), Math.cos(a) * (0.12 + l * 0.7)];
      B.tube(p, e, 0.011, i % 2 ? '#a8604a' : '#b98d84', 3);
    }
  return [{ g: B.geo(), m: 'plain' }, { g: geometry({ pos, nor, col }), m: 'foliage' }];
}
