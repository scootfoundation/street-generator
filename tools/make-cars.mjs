// Turns downloaded car models into assets/cars.bin and assets/cars.json, which js/carmodels.js opens.
//   node tools/make-cars.mjs <folder of .glb files named as in CARS> [<folder with node_modules>]
// Needs the npm packages three@0.187.0, meshoptimizer and sharp. Who made each model, and its licence, is in CREDITS.txt.
// Each triangle is given one of the app's own materials and a plain colour, so a car takes any paint and needs no pictures.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { CARS, PALETTE } from './cars-list.mjs';

const [, , from, libs = process.cwd()] = process.argv;
const need = createRequire(libs + '/');
const sharp = need('sharp');
const T = await import(pathToFileURL(need.resolve('three')).href.replace('three.cjs', 'three.module.js'));
const { MeshoptSimplifier: S } = await import(pathToFileURL(need.resolve('meshoptimizer')).href).then(async m => (m.MeshoptSimplifier ? m : m.default));
await S.ready;

/** each number as its difference from the one before it, low bytes then high bytes, which zips far smaller. js/carmodels.js undoes it */
function runs(a, count, wide) {
  const out = new Uint8Array(a.length * 2);
  for (let q = 0, o = 0; q < wide; q++)
    for (let i = 0; i < count; i++, o++) {
      const d = ((a[i * wide + q] - (i ? a[(i - 1) * wide + q] : 0)) << 16) >> 16; // the short way round 16 bits
      const z = (d << 1) ^ (d >> 31);
      out[o] = z & 255;
      out[o + a.length] = (z >> 8) & 255;
    }
  return out;
}

const lin = h => new T.Color(h).toArray();
const WHITE = [1, 1, 1];
const V = a => new T.Vector3(...a);

/* ---- reading ---- */
const KINDS = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const opened = new Map();

/** every triangle of a file: { node, mat, p: 3 corners, n: 3 directions, t: 3 picture corners } */
async function open(id) {
  if (opened.has(id)) return opened.get(id);
  const b = readFileSync(`${from}/${id}.glb`);
  const len = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + len));
  const base = 28 + len;
  const read = i => {
    const a = j.accessors[i];
    const v = j.bufferViews[a.bufferView];
    const K = KINDS[a.componentType];
    const w = WIDE[a.type];
    const size = K.BYTES_PER_ELEMENT;
    const step = (v.byteStride || w * size) / size;
    const at = base + (v.byteOffset || 0) + (a.byteOffset || 0);
    const all = new K(b.buffer.slice(b.byteOffset + at, b.byteOffset + at + ((a.count - 1) * step + w) * size));
    return k => Array.from(all.subarray(k * step, k * step + w));
  };
  const pictures = await Promise.all(
    j.materials.map(async m => {
      const t = m.pbrMetallicRoughness?.baseColorTexture;
      if (!t) return null;
      const v = j.bufferViews[j.images[j.textures[t.index].source].bufferView];
      const at = base + (v.byteOffset || 0);
      const { data, info } = await sharp(b.subarray(at, at + v.byteLength)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      return { data, w: info.width, h: info.height };
    }),
  );
  const out = [];
  const walk = (i, up) => {
    const q = j.nodes[i];
    const m = new T.Matrix4();
    if (q.matrix) m.fromArray(q.matrix);
    else m.compose(V(q.translation || [0, 0, 0]), new T.Quaternion(...(q.rotation || [0, 0, 0, 1])), V(q.scale || [1, 1, 1]));
    m.premultiply(up);
    if (q.mesh !== undefined) {
      const turn = new T.Matrix3().getNormalMatrix(m);
      const flip = m.determinant() < 0;
      for (const r of j.meshes[q.mesh].primitives) {
        const P = read(r.attributes.POSITION);
        const N = read(r.attributes.NORMAL);
        const U = r.attributes.TEXCOORD_0 === undefined ? () => [0, 0] : read(r.attributes.TEXCOORD_0);
        const I = read(r.indices);
        for (let k = 0; k < j.accessors[r.indices].count; k += 3) {
          const c = (flip ? [0, 2, 1] : [0, 1, 2]).map(e => I(k + e)[0]);
          out.push({
            node: q.name || '',
            mat: j.materials[r.material].name,
            pic: pictures[r.material],
            base: j.materials[r.material].pbrMetallicRoughness?.baseColorFactor?.slice(0, 3) || [0.8, 0.8, 0.8],
            p: c.map(e => V(P(e)).applyMatrix4(m).toArray()),
            n: c.map(e => V(N(e)).applyMatrix3(turn).normalize().toArray()),
            t: c.map(U),
          });
        }
      }
    }
    for (const e of q.children || []) walk(e, m);
  };
  for (const i of j.scenes[j.scene || 0].nodes) walk(i, new T.Matrix4());
  opened.set(id, out);
  return out;
}

const box = ts => {
  const b = new T.Box3();
  for (const t of ts) for (const p of t.p) b.expandByPoint(V(p));
  return b;
};
const moved = (t, m) => {
  const turn = new T.Matrix3().getNormalMatrix(m);
  const flip = m.determinant() < 0;
  const go = l => (flip ? [l[0], l[2], l[1]] : l);
  return { ...t, p: go(t.p.map(p => V(p).applyMatrix4(m).toArray())), n: go(t.n.map(n => V(n).applyMatrix3(turn).normalize().toArray())), t: go(t.t) };
};

/** the file's car with its nose to +z, wheels on y = 0, c.l metres long */
async function placed(c) {
  let all = (await open(c.file)).filter(t => !c.drop?.test(t.node + '|' + t.mat));
  if (c.among) {
    // one of several cars in the file: its body, and the wheels under it
    const b = box(all.filter(t => c.among.test(t.node))).expandByScalar(0.25);
    all = all.filter(t => (c.among.test(t.node) || c.wheel.test(t.node + '|' + t.mat)) && t.p.every(p => b.containsPoint(V(p))));
  }
  const turned = all.map(t => moved(t, new T.Matrix4().makeRotationY((c.turn * Math.PI) / 180)));
  const b = box(turned);
  const s = c.l / (b.max.z - b.min.z);
  const m = new T.Matrix4().makeScale(s * (c.wide || 1), s * (c.tall || 1), s);
  const mid = b.getCenter(new T.Vector3());
  m.multiply(new T.Matrix4().makeTranslation(-mid.x, -b.min.y, -mid.z));
  const out = turned.map(t => moved(t, m));
  if (c.along) for (const t of out) for (const p of t.p) p[2] = between(c.along, p[2]);
  return c.loose ? islands(out).filter(l => !c.loose(box(l))).flat() : out;
}
/** [from, to] pairs in order: where a point that was at z has moved to */
function between(pairs, z) {
  const i = Math.max(1, pairs.findIndex(q => q[0] >= z) < 0 ? pairs.length - 1 : pairs.findIndex(q => q[0] >= z));
  const [[a, b], [e, f]] = [pairs[i - 1], pairs[i]];
  return b + ((z - a) / (e - a)) * (f - b);
}
/** the triangles in groups that touch */
function islands(ts) {
  const top = ts.map((_, i) => i);
  const find = i => (top[i] === i ? i : (top[i] = find(top[i])));
  const at = new Map();
  ts.forEach((t, i) => {
    for (const p of t.p) {
      const k = p.map(v => Math.round(v * 2000)).join();
      if (at.has(k)) top[find(i)] = find(at.get(k));
      else at.set(k, i);
    }
  });
  return Object.values(Object.groupBy(ts, (_, i) => find(i)));
}

const isWheel = (c, t) => c.wheel.test(t.node + '|' + t.mat);
/** the wheel at each corner: { x, y, z, r, w } */
function axles(c, ts) {
  const out = [];
  for (const sx of [1, -1])
    for (const sz of [1, -1]) {
      const b = box(ts.filter(t => isWheel(c, t) && t.p[0][0] * sx > 0 && t.p[0][2] * sz > 0));
      const m = b.getCenter(new T.Vector3());
      out.push({ sx, sz, x: m.x, y: m.y, z: m.z, r: (b.max.z - b.min.z) / 2, w: b.max.x - b.min.x });
    }
  return out;
}

/* ---- colour ---- */
function sample(pic, u, v) {
  const wrap = a => a - Math.floor(a);
  const x = Math.min(pic.w - 1, (wrap(u) * pic.w) | 0);
  const y = Math.min(pic.h - 1, (wrap(v) * pic.h) | 0);
  const o = (y * pic.w + x) * 3;
  return [0, 1, 2].map(k => pic.data[o + k] / 255);
}
const SPOTS = [[1 / 3, 1 / 3, 1 / 3], [0.7, 0.15, 0.15], [0.15, 0.7, 0.15], [0.15, 0.15, 0.7], [0.45, 0.45, 0.1], [0.1, 0.45, 0.45], [0.45, 0.1, 0.45]];
const at = (t, w) => sample(t.pic, ...[0, 1].map(k => t.t[0][k] * w[0] + t.t[1][k] * w[1] + t.t[2][k] * w[2]));

/** cut a pictured triangle until each piece is close to one colour */
function pieces(t, fine, depth = 0) {
  const c = SPOTS.map(w => at(t, w));
  const mean = [0, 1, 2].map(k => c.reduce((a, q) => a + q[k], 0) / c.length);
  const off = Math.max(...c.map(q => Math.hypot(...q.map((v, k) => v - mean[k]))));
  const len = [0, 1, 2].map(i => Math.hypot(...[0, 1, 2].map(k => t.p[i][k] - t.p[(i + 1) % 3][k])));
  const i = len.indexOf(Math.max(...len));
  if (off < 0.16 || len[i] < fine || depth > 14) return [{ ...t, srgb: mean }];
  const a = i;
  const b = (i + 1) % 3;
  const d = (i + 2) % 3;
  const half = l => l[a].map((v, k) => (v + l[b][k]) / 2);
  const mid = { p: half(t.p), n: V(half(t.n)).normalize().toArray(), t: half(t.t) };
  const tri = (x, y, z) => ({ ...t, p: [x.p, y.p, z.p], n: [x.n, y.n, z.n], t: [x.t, y.t, z.t] });
  const at3 = e => ({ p: t.p[e], n: t.n[e], t: t.t[e] });
  return [...pieces(tri(at3(a), mid, at3(d)), fine, depth + 1), ...pieces(tri(mid, at3(b), at3(d)), fine, depth + 1)];
}

/** the app's material and colour for a triangle: [material, linear colour] */
function finish(c, t) {
  const z = (t.p[0][2] + t.p[1][2] + t.p[2][2]) / 3;
  let f = typeof c.look === 'function' ? c.look(t) : null;
  if (!f) {
    const k = Object.keys(c.mats).find(k => new RegExp(k).test(t.node + '|' + t.mat));
    if (!k) throw Error(`${c.file}: no finish for ${t.node} | ${t.mat}`);
    f = c.mats[k];
  }
  if (f === 'paint') return ['paint', WHITE];
  if (f === 'glass') return ['vpane', WHITE];
  if (f === 'own') return ['plain', t.base];
  if (f === 'bright') return ['gloss', t.base];
  if (f[0] === '#') return ['gloss', lin(f)];
  if (f[0] === '-') return ['plain', lin(f.slice(1))];
  const [r, g, b] = t.srgb || [0.1, 0.1, 0.1];
  const top = Math.max(r, g, b);
  if (f === 'rim') return ['gloss', lin(top > 0.35 ? '#868c90' : '#1b1d1f')];
  if (f === 'lamp') {
    if (top > 0.13 && r > g * 1.9) return ['gloss', lin(z > 0 ? PALETTE.amber : PALETTE.tail)];
    if (top > 0.3 && r > b * 1.9) return ['gloss', lin(PALETTE.amber)];
    if (z > 0 && top > (c.bright || 0.45)) return ['lens', WHITE];
    return ['gloss', lin(top > 0.45 ? '#a9afb3' : top > 0.25 ? '#70777c' : '#22262a')];
  }
  if (f === 'hue') {
    // a body painted one strong colour in its picture
    if (c.hue(r, g, b, t)) return ['paint', WHITE];
  }
  if (f === 'body') {
    if (r > 0.15 && r > g * 2) return ['gloss', lin(PALETTE.tail)];
    if (top > 0.45 && top - Math.min(r, g, b) < 0.2) return ['paint', WHITE];
    return ['gloss', lin('#141618')];
  }
  const cap = Math.min(1, 0.42 / Math.max(top, 0.01)); // plastic, not the near-white it is drawn in
  const step = v => Math.round(v * cap * 12) / 12; // few colours, so that corners can be shared
  return [f === 'dull' ? 'plain' : 'gloss', new T.Color().setRGB(step(r), step(g), step(b), T.SRGBColorSpace).toArray()];
}

/* ---- laying things on the body: lettering, badges, number plates ---- */
function caster(ts) {
  const boxes = ts.map(t => box([t]));
  return (o, d) => {
    const ray = new T.Ray(V(o), V(d));
    let best = null;
    const hit = new T.Vector3();
    ts.forEach((t, i) => {
      if (!ray.intersectsBox(boxes[i])) return;
      if (!ray.intersectTriangle(V(t.p[0]), V(t.p[1]), V(t.p[2]), false, hit)) return;
      const far = hit.distanceTo(ray.origin);
      if (!best || far < best.far) best = { far, p: hit.toArray(), n: t.n[0] };
    });
    return best;
  };
}

/* ---- lighter versions ---- */
function welded(ts) {
  const P = [], N = [], C = [], I = [], seen = new Map();
  for (const t of ts)
    for (let i = 0; i < 3; i++) {
      const k = [...t.p[i].map(v => Math.round(v * 2000)), ...t.n[i].map(v => Math.round(v * 24)), ...t.c.map(v => Math.round(v * 255))].join();
      let e = seen.get(k);
      if (e === undefined) {
        seen.set(k, (e = P.length / 3));
        P.push(...t.p[i]);
        N.push(...t.n[i]);
        C.push(...t.c);
      }
      I.push(e);
    }
  const out = [];
  for (let i = 0; i < I.length; i += 3) if (I[i] !== I[i + 1] && I[i + 1] !== I[i + 2] && I[i] !== I[i + 2]) out.push(I[i], I[i + 1], I[i + 2]);
  return { P: new Float32Array(P), N: new Float32Array(N), C: new Float32Array(C), I: new Uint32Array(out) };
}
/** fewer triangles: `keep` of them, moving no more than `off` metres */
function lighter(g, keep, off, rough) {
  const want = Math.max(12, Math.floor((g.I.length * keep) / 3) * 3);
  if (keep >= 1 && !off) return g;
  const A = new Float32Array((g.P.length / 3) * 6);
  for (let i = 0; i < g.P.length / 3; i++) {
    A.set(g.N.subarray(i * 3, i * 3 + 3), i * 6);
    A.set(g.C.subarray(i * 3, i * 3 + 3), i * 6 + 3);
  }
  let [I] = S.simplifyWithAttributes(g.I, g.P, 3, A, 6, [0.3, 0.3, 0.3, 1, 1, 1], null, want, off, ['ErrorAbsolute']);
  if (rough && I.length > want * 1.25) [I] = S.simplifyWithAttributes(g.I, g.P, 3, A, 6, [0.05, 0.05, 0.05, 0.3, 0.3, 0.3], null, want, off * 2, ['ErrorAbsolute', 'Permissive', 'Prune']);
  return { ...g, I };
}
function compact(g) {
  const to = new Map();
  const I = Array.from(g.I, i => to.get(i) ?? (to.set(i, to.size), to.size - 1));
  const from = [...to.keys()];
  const pick = a => from.flatMap(i => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]]);
  return { P: pick(g.P), N: pick(g.N), C: pick(g.C), I };
}

/** headlamps: a silver bowl, with the lamp itself (the part that lights up) in the middle of it */
function lenses(out, c) {
  const all = out.filter(t => t.m === 'lens');
  for (const s of [1, -1]) {
    const mine = all.filter(t => t.p[0][0] * s > 0 && t.p[0][1] > (c.fog || 0.58));
    const b = box(mine);
    const m = b.getCenter(new T.Vector3());
    const z = b.getSize(new T.Vector3());
    for (const t of mine) t.bowl = p => Math.hypot((p[0] - m.x) / z.x, (p[1] - m.y) / z.y) < 0.3;
  }
  const cut = t => {
    const len = [0, 1, 2].map(i => V(t.p[i]).distanceTo(V(t.p[(i + 1) % 3])));
    const a = len.indexOf(Math.max(...len));
    if (!t.bowl || len[a] < 0.05) return [t];
    const [b, d] = [(a + 1) % 3, (a + 2) % 3];
    const mid = l => l[a].map((v, k) => (v + l[b][k]) / 2);
    const P = mid(t.p), N = mid(t.n);
    return [...cut({ ...t, p: [t.p[a], P, t.p[d]], n: [t.n[a], N, t.n[d]] }), ...cut({ ...t, p: [P, t.p[b], t.p[d]], n: [N, t.n[b], t.n[d]] })];
  };
  const done = all.flatMap(cut).map(t => {
    const p = [0, 1, 2].map(k => (t.p[0][k] + t.p[1][k] + t.p[2][k]) / 3);
    return { ...t, m: 'gloss', c: lin(t.bowl?.(p) ? PALETTE.head : '#a9afb3') };
  });
  const rest = out.filter(t => t.m !== 'lens');
  out.length = 0;
  for (const t of [...rest, ...done]) out.push(t);
}

/* ---- one car ---- */
async function car(c) {
  let ts = await placed(c);
  if (c.wheels) {
    const own = axles(c, ts);
    const d = CARS[c.wheels];
    const other = await placed(d);
    const lent = other.filter(t => isWheel(d, t) && t.p[0][0] > 0 && t.p[0][2] > 0);
    const w = axles(d, other)[0];
    ts = ts.filter(t => !isWheel(c, t));
    for (const a of own) {
      const s = (c.tyre || a.r) / w.r;
      const m = new T.Matrix4().makeTranslation(a.sx * Math.abs(a.x), c.tyre || a.r, a.z).scale(new T.Vector3(a.sx * s * (c.tread || 1), s, s)).multiply(new T.Matrix4().makeTranslation(-w.x, -w.y, -w.z));
      ts.push(...lent.map(t => ({ ...moved(t, m), as: d })));
    }
  }
  const out = [];
  for (const t of ts) {
    const k = t.as || c;
    for (const q of t.pic ? pieces(t, c.fine || 0.03) : [t]) {
      const [m, col] = finish(k, q);
      out.push({ p: q.p, n: q.n, m, c: col, node: t.node + '|' + t.mat });
    }
  }
  lenses(out, c);
  const skin = out.filter(t => t.m === 'paint' || t.m === 'gloss');
  const cast = caster(skin);
  const put = (corners, n, m, col) => {
    for (const i of corners.length === 4 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 2]]) {
      const p = i.map(e => corners[e]);
      const u = V(p[1]).sub(V(p[0])).cross(V(p[2]).sub(V(p[0])));
      out.push({ p: u.dot(V(n)) < 0 ? [p[0], p[2], p[1]] : p, n: [n, n, n], m, c: lin(col), node: 'added' });
    }
  };
  // blank number plates, which js/plates.js finds by their colour
  for (const [way, y] of [[1, c.plates[0]], [-1, c.plates[1]]]) {
    const z = Math.max(...[-0.15, 0, 0.15].flatMap(x => [-0.05, 0, 0.05].map(h => (cast([x, y + h, way * 9], [0, 0, -way])?.p[2] ?? 0) * way))) + 0.012;
    const q = (a, h, e) => [[-a, y - h, way * (z + e)], [a, y - h, way * (z + e)], [a, y + h, way * (z + e)], [-a, y + h, way * (z + e)]];
    put(q(0.185, 0.068, -0.004), [0, 0, way], 'plain', '#17191b');
    put(q(0.17, 0.056, 0), [0, 0, way], 'gloss', PALETTE.plate);
  }
  c.extra?.({
    /** a flat outline of [z, y] corners, three or four, on side s */
    side(s, pts, col, lift = 0.005) {
      const on = pts.map(([z, y]) => cast([s * 4, y, z], [-s, 0, 0]));
      if (on.every(Boolean)) put(on.map(h => [h.p[0] + s * lift, h.p[1], h.p[2]]), [s, 0, 0], 'plain', col);
    },
    box(x, y, z, w, h, l, m, col) {
      const g = new T.BoxGeometry(w, h, l).toNonIndexed();
      const P = g.attributes.position;
      const N = g.attributes.normal;
      for (let i = 0; i < P.count; i += 3) out.push({ p: [0, 1, 2].map(k => [P.getX(i + k) + x, P.getY(i + k) + y, P.getZ(i + k) + z]), n: [0, 1, 2].map(k => [N.getX(i + k), N.getY(i + k), N.getZ(i + k)]), m, c: lin(col), node: 'added' });
    },
    roof: z => cast([0, 5, z], [0, -1, 0]).p[1],
  });
  return out;
}

const body = [], info = { colours: [], cars: {} };
const colour = new Map();
const near = a => {
  const k = a.map(v => Math.round(v * 400)).join();
  if (!colour.has(k)) {
    colour.set(k, colour.size);
    info.colours.push(a.map(v => +v.toFixed(5)));
  }
  return colour.get(k);
};
const ORDER = ['paint', 'vpane', 'vglass', 'gloss', 'plain'];
function store(name, groups) {
  const list = [];
  let n = 0;
  for (const m of ORDER) {
    const g = groups[m];
    if (!g?.I.length) continue;
    const v = g.P.length / 3;
    if (v > 65535) throw Error(name + ' is too detailed');
    body.push(
      runs(g.I, g.I.length, 1),
      runs(g.P.map(x => Math.round(x * 4000)), v, 3),
      runs(g.N.map(x => Math.round(x * 127)), v, 3),
      runs(Array.from({ length: v }, (_, i) => near(g.C.slice(i * 3, i * 3 + 3))), v, 1),
    );
    list.push({ m, v, i: g.I.length });
    n += g.I.length / 3;
  }
  info.cars[name] = { parts: list };
  return n;
}
const group = ts => Object.groupBy(ts, t => t.m);

for (const [name, c] of Object.entries(CARS)) {
  const ts = await car(c);
  const full = {}, far = {};
  for (const [m, l] of Object.entries(group(ts))) full[m] = compact(lighter(welded(l), c.keep || 1, c.keep ? 0.004 : 0));
  // from a distance: no cabin, no underside, dark glass
  const seen = ts.filter(t => !(t.m === 'vpane' && t.p[0][1] < c.sill) && !c.inside.test(t.node) && !(t.n[0][1] < -0.5 && t.p[0][1] < 0.5)).map(t => (t.m === 'vpane' ? { ...t, m: 'vglass' } : t));
  for (const [m, l] of Object.entries(group(seen))) far[m] = compact(lighter(welded(l), Math.min(1, 4000 / seen.length), 0.05, true));
  const a = store(name, full), b = store(name + '_lo', far);
  info.cars[name].seats = c.seats;
  const z = box(ts).getSize(new T.Vector3());
  const lit = k => ts.filter(t => t.c.every((v, i) => Math.abs(v - lin(PALETTE[k])[i]) < 1e-4)).length;
  console.log(name.padEnd(8), `${a} / ${b} triangles, ${[z.z, z.x, z.y].map(v => v.toFixed(2)).join(' x ')} m, lamps ${lit('head')} ${lit('tail')}`);
}
const bin = gzipSync(Buffer.concat(body), { level: 9 });
const root = new URL('..', import.meta.url);
writeFileSync(new URL('assets/cars.bin', root), bin);
writeFileSync(new URL('assets/cars.json', root), JSON.stringify(info));
console.log((bin.length / 1e6).toFixed(2), 'MB,', info.colours.length, 'colours');
