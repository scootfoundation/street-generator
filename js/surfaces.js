// How surfaces look in a path-traced picture: material changes from the live view, joints, wear and stains, and trees.
import * as T from 'three';
import { tree, bush, SPECIES } from './trees.js';
import { aklTree } from './places/auckland-trees.js';
import { MATTER, weather, groundWeather } from './matter.js';
import { dull, tramBase } from './tram-finish.js';
const EARTH = /^(flags|slab|plaza|pavers|kerb)$/,
  ROAD = /^(asphalt|footseal|repair|bike|bus|white|yellow|tactile|bluestone|granite)$/;
/** paving photograph with its joints and marks drawn in more strongly */
const paved = (tex, t, n) => {
  if (tex.has(t)) return tex.get(t);
  const i = t.image,
    e = document.createElement('canvas'),
    w = (e.width = i.width),
    h = (e.height = i.height),
    x = e.getContext('2d'),
    L = w / 1536;
  x.drawImage(i, 0, 0);
  x.strokeStyle = 'rgba(38,35,31,.62)';
  x.lineWidth = 5 * L;
  for (let k = 0; k <= n; k++) {
    const a = (k / n) * w;
    x.beginPath();
    x.moveTo(a, 0);
    x.lineTo(a, h);
    x.moveTo(0, a);
    x.lineTo(w, a);
    x.stroke();
  }
  for (let k = 0; k < 150; k++) {
    const r = j => Math.abs(Math.sin(k * 91.3 + j * 17.7) * 9731) % 1;
    x.fillStyle = `rgba(40,37,34,${0.12 + r(3) * 0.3})`;
    x.beginPath();
    x.ellipse(r(1) * w, r(2) * h, (2 + r(4) * 4) * L, (2 + r(5) * 3) * L, r(6) * 3, 0, 7);
    x.fill();
  }
  const c = t.clone();
  c.source = new T.Source(e);
  c.needsUpdate = true;
  tex.set(t, c);
  return c;
};
/** how shiny each spot is, at half size: nobody sees the difference, and these take as much memory as the colours do */
const half = (t, tex) => {
  const key = t.uuid + 'half';
  if (tex.has(key)) return tex.get(key);
  const i = t.image,
    c = t.clone();
  if (i?.width > 256) {
    const e = document.createElement('canvas');
    e.width = i.width / 2;
    e.height = i.height / 2;
    e.getContext('2d').drawImage(i, 0, 0, e.width, e.height);
    c.source = new T.Source(e);
  }
  c.needsUpdate = true;
  tex.set(key, c);
  return c;
};
const COAT = /^(paint|gloss)$/;
/** road dust on painted vehicles: thickest along the sills, gone by window height */
export const grime = k =>
  COAT.test(k)
    ? g => {
        const p = g.attributes.position,
          c = g.attributes.color;
        for (let i = 0; i < p.count; i++) {
          const f =
              0.15 * (1 - step(0.1, 1.05, p.getY(i))) * (0.75 + 0.25 * hash(Math.round(p.getZ(i) * 3), 7)),
            d = [0.3, 0.27, 0.23];
          for (let j = 0; j < 3; j++) {
            const a = c.array[i * 4 + j];
            c.array[i * 4 + j] = a * (1 - f) + Math.min(a, d[j]) * f;
          }
        }
      }
    : null;
/** path-tracer version of live material m, called k; map() copies a texture, dark = lights are on */
export const surface = (m, k, map, tex, dark) => dull(finish(m, tramBase(k), map, tex, dark), k, dark);
function finish(m, k, map, tex, dark) {
  k = k.replace(/_(old|fresh)$/, '');
  const q = new T.MeshPhysicalMaterial({
    color: m.color,
    map: map(m.map),
    roughness: Math.max(0.05, m.roughness),
    metalness: m.metalness,
    vertexColors: m.vertexColors,
    side: k === 'roadsign' ? T.FrontSide : T.DoubleSide,
  });
  if (m.normalMap) {
    q.normalMap = map(m.normalMap);
    q.normalScale.setScalar(m.normalScale.x);
    q.bumpScale = m.normalScale.y; // how deep it is: see relief.js
  }
  if (m.roughnessMap) q.roughnessMap = half(m.roughnessMap, tex);
  if (m.alphaMap) q.alphaMap = map(m.alphaMap);
  if (dark && k === 'vglass') {
    q.emissive.set(1, 0.85, 0.6);
    q.emissiveIntensity = 0.02;
  }
  if (/^tram(dest2?|time)$/.test(k)) {
    // tramdest2: where the ones that go the other way are heading
    q.emissive.set(1, 1, 1);
    q.emissiveMap = q.map;
    q.emissiveIntensity = k === 'tramtime' ? (dark ? 5 : 2) : dark ? 9 : 12; // the ones on the tram are read through tinted glass, in full sun
  }
  if (/^(flags|slab|plaza)$/.test(k)) q.map = paved(tex, m.map, k === 'plaza' ? 6 : 4);
  if (k === 'lawn') q.color.set('#67743f'); // in full light the live colour looks like plastic
  if (EARTH.test(k)) q.color.multiplyScalar(0.62);
  else if (ROAD.test(k)) q.color.multiplyScalar(0.8);
  if (COAT.test(k)) {
    q.metalness = 0;
    q.roughness = 0.6;
    q.color.multiplyScalar(0.8);
    q.clearcoat = 1;
    q.clearcoatRoughness = k === 'paint' ? 0.015 : 0.03;
  } // painted metal: a duller colour under a clear coat that mirrors the street
  if (k === 'vglass') {
    q.metalness = 0;
    q.roughness = 0.02;
    q.ior = 2;
  }
  if (k === 'vpane') {
    q.color.set('#d3dcd7');
    q.roughness = 0;
    q.metalness = 0;
    q.ior = 1.45;
    q.transmission = 1;
    q.thinWall = true;
    q.transparent = false;
    q.opacity = 1;
    return q;
  }
  if (/^leaf/.test(k)) {
    q.alphaTest = 0.4;
    q.roughness = 0.6;
    q.specularIntensity = 0.4;
    q.color.set(0.95, 0.88, 0.72);
  } else if (m.alphaTest) q.alphaTest = 0.5;
  if (dark && /^signs_/.test(k)) {
    q.emissive.set(1, 1, 1);
    q.emissiveMap = q.map;
    q.emissiveIntensity = 0.55;
  }
  if (k === 'foliage') {
    q.roughness = 0.55;
    q.specularIntensity = 0.5;
    q.transmission = 0.3;
    q.ior = 1.4;
    q.thinWall = true;
  }
  if (m.transparent) {
    q.transparent = true;
    q.opacity = m.opacity;
  }
  return q;
}

/* ---- wear: large surfaces get their unevenness, stains and dirt from a fine mesh of colours ---- */
const KNOTS = 65536,
  knotX = new Float64Array(KNOTS).fill(NaN),
  knotY = new Float64Array(KNOTS),
  knotV = new Float64Array(KNOTS);
/** hash() of whole numbers. The same few are asked for over and over, so they are kept: a sine takes ten times as long */
const knot = (i, j) => {
  const k = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 16;
  if (knotX[k] !== i || knotY[k] !== j) {
    knotX[k] = i;
    knotY[k] = j;
    knotV[k] = hash(i, j);
  }
  return knotV[k];
};
export const hash = (x, y) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  },
  vn = (x, y) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      f = x - i,
      g = y - j,
      u = f * f * (3 - 2 * f),
      w = g * g * (3 - 2 * g);
    return (
      (knot(i, j) * (1 - u) + knot(i + 1, j) * u) * (1 - w) +
      (knot(i, j + 1) * (1 - u) + knot(i + 1, j + 1) * u) * w
    );
  },
  fbm = (x, y) => {
    let s = 0,
      a = 0.5;
    for (let i = 0; i < 4; i++) {
      s += a * vn(x, y);
      x = x * 2.03 + 17;
      y = y * 2.03 + 17;
      a *= 0.5;
    }
    return s;
  },
  step = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
const FLOOR = /^(buslane|aklpaint|track|tactile|tactileY)$/,
  LAID = /^(tar|wear|decal|service|groove|rail|edge)$/; // LAID: thin things on the road that keep their own colour
/** a list of numbers that grows: a plain one takes several times the room and time */
class Long {
  constructor(Kind) {
    this.a = new Kind(4096);
    this.n = 0;
  }
  room(k) {
    if (this.n + k <= this.a.length) return;
    const was = this.a;
    this.a = new was.constructor(was.length * 2);
    this.a.set(was);
  }
  add(x) {
    this.room(1);
    this.a[this.n++] = x;
  }
  add3(x, y, z) {
    this.room(3);
    this.a[this.n++] = x;
    this.a[this.n++] = y;
    this.a[this.n++] = z;
  }
  all() {
    return this.a.subarray(0, this.n);
  }
}
export function wear(g, k, eye, H) {
  const age = MATTER[k]?.age || 1,
    wall = !!MATTER[k] && !MATTER[k].lies;
  if (!MATTER[k] && !FLOOR.test(k) && !LAID.test(k)) return g;
  const A = g.attributes,
    ix = g.index ? g.index.array : null,
    n = ix ? ix.length : A.position.count,
    P = A.position.array,
    N0 = A.normal.array,
    U = A.uv.array,
    C = A.color.array,
    tint = A.color.itemSize;
  // corners being worked on, one row each: position, normal, uv, height above the ground, colour. At most 3, and one more for every cut
  const ROW = 9 + tint,
    V = new Float64Array(ROW * 24),
    from = new Int32Array(24); // which corner of the shape it is, or -1 for one made by cutting
  const get = (r, i) => {
      const o = r * ROW;
      for (let q = 0; q < 3; q++) {
        V[o + q] = P[i * 3 + q];
        V[o + 3 + q] = N0[i * 3 + q];
      }
      V[o + 6] = U[i * 2];
      V[o + 7] = U[i * 2 + 1];
      V[o + 8] = V[o + 1] - H(V[o], V[o + 2], V[o + 1]);
      for (let q = 0; q < tint; q++) V[o + 9 + q] = C[i * tint + q];
      from[r] = i;
    },
    mid = (r, a, b) => {
      for (let q = 0, o = r * ROW, i = a * ROW, j = b * ROW; q < ROW; q++)
        V[o + q] = (V[i + q] + V[j + q]) / 2;
      from[r] = -1;
    },
    d2 = (a, b) => {
      const x = V[a * ROW] - V[b * ROW],
        y = V[a * ROW + 1] - V[b * ROW + 1],
        z = V[a * ROW + 2] - V[b * ROW + 2];
      return x * x + y * y + z * z;
    };
  const plain = LAID.test(k),
    coarse = k === 'trim' ? 3 : 1, // mouldings are long thin strips: cut finely they make a million slivers
    out = {
      position: new Long(Float64Array),
      normal: new Long(Float64Array),
      uv: new Long(Float32Array),
      color: new Long(Float32Array),
      up: new Long(Float64Array),
    },
    order = new Long(Uint32Array),
    seen = new Int32Array(A.position.count).fill(-1); // corners of pieces small enough to leave whole are shared, as mouldings have a great many
  let count = 0;
  const give = r => {
    const o = r * ROW,
      x = V[o],
      y = V[o + 1],
      z = V[o + 2];
    out.position.add3(x, y, z);
    out.normal.add3(V[o + 3], V[o + 4], V[o + 5]);
    out.uv.add(V[o + 6]);
    out.uv.add(V[o + 7]);
    out.up.add(V[o + 8]);
    if (plain) {
      for (let q = 0; q < tint; q++) out.color.add(V[o + 9 + q]);
      return count++;
    }
    const [m, warm] = wall ? weather(x + z * 1.07, y, y - H(x, z), age, fbm) : groundWeather(x, z, fbm);
    out.color.add3(V[o + 9] * (m * (1 + warm * 0.5)), V[o + 10] * m, V[o + 11] * (m * (1 - warm)));
    for (let q = 3; q < tint; q++) out.color.add(V[o + 9 + q]);
    return count++;
  };
  const put = r => {
    const i = from[r];
    if (i < 0) order.add(give(r));
    else order.add(seen[i] < 0 ? (seen[i] = give(r)) : seen[i]);
  };
  const cut = (a, b, c, depth) => {
    const ab = d2(a, b),
      bc = d2(b, c),
      ca = d2(c, a),
      w = ab > bc ? (ab > ca ? 0 : 2) : bc > ca ? 1 : 2,
      L = Math.sqrt(w === 0 ? ab : w === 1 ? bc : ca),
      o = a * ROW,
      far = Math.max(0, Math.hypot(V[o] - eye.x, V[o + 1] - eye.y, V[o + 2] - eye.z) - L),
      lim = coarse * Math.max(0.6, far * 0.035);
    if (L <= lim || depth > 15) {
      put(a);
      put(b);
      put(c);
      return;
    }
    const m = depth + 3;
    if (w === 0) {
      mid(m, a, b);
      cut(a, m, c, depth + 1);
      cut(m, b, c, depth + 1);
    } else if (w === 1) {
      mid(m, b, c);
      cut(a, b, m, depth + 1);
      cut(a, m, c, depth + 1);
    } else {
      mid(m, c, a);
      cut(a, b, m, depth + 1);
      cut(m, b, c, depth + 1);
    }
  };
  // most pieces need no cutting: measure them straight from the arrays and make each corner once
  const long = (i, j) => {
    const x = P[i] - P[j],
      y = P[i + 1] - P[j + 1],
      z = P[i + 2] - P[j + 2];
    return x * x + y * y + z * z;
  };
  for (let i = 0; i < n; i += 3) {
    const a = ix ? ix[i] : i,
      b = ix ? ix[i + 1] : i + 1,
      c = ix ? ix[i + 2] : i + 2,
      o = a * 3,
      L = Math.sqrt(Math.max(long(o, b * 3), long(b * 3, c * 3), long(c * 3, o)));
    if (
      L >
      coarse * Math.max(0.6, (Math.hypot(P[o] - eye.x, P[o + 1] - eye.y, P[o + 2] - eye.z) - L) * 0.035)
    ) {
      get(0, a);
      get(1, b);
      get(2, c);
      cut(0, 1, 2, 0);
      continue;
    }
    for (let q = 0; q < 3; q++) {
      const v = q === 0 ? a : q === 1 ? b : c;
      if (seen[v] < 0) {
        get(0, v);
        seen[v] = give(0);
      }
      order.add(seen[v]);
    }
  }
  // the live view keeps layers on the road up to 27 mm apart so they don't flicker; seen from low down in a picture each would be a raised sheet
  // with a dark gap under it. Here they lie within about 1 mm of each other, and further apart only where that is too small to see.
  const O = out.position.all(),
    N = out.normal.all(),
    high = out.up.all();
  for (let i = 0; i < O.length; i += 3) {
    if (N[i + 1] < 0.9) continue; // sides
    const up = high[i / 3],
      path = up > 0.14 && up < 0.17,
      on = path && (plain || /^tactile/.test(k)) ? 0.15 : 0,
      paint = /^(white|yellow)/.test(k) ? 0.00025 : 0, // clear of the dust at the gutter: at one height, rays slip between the two and the line turns black
      g = H(O[i], O[i + 2], O[i + 1]) + on + paint,
      h = up - on;
    if (path && !on) {
      O[i + 1] = g + up; // the paving itself follows the ground as closely as what lies on it, or that sinks in
      continue;
    }
    if (k === 'service' && up > 0.155) continue; // sprayed over uneven slabs
    if (h > -0.022 && h < 0.018)
      O[i + 1] =
        g +
        h *
          Math.min(
            1,
            (h < 0 ? 0.02 : 0.07) + Math.hypot(O[i] - eye.x, O[i + 1] - eye.y, O[i + 2] - eye.z) * 0.002,
          );
  }
  const r = new T.BufferGeometry();
  r.setAttribute('position', new T.BufferAttribute(new Float32Array(O), 3));
  r.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3));
  r.setAttribute('uv', new T.BufferAttribute(out.uv.all().slice(), 2));
  r.setAttribute('color', new T.BufferAttribute(out.color.all().slice(), tint));
  r.setIndex(new T.BufferAttribute(order.all().slice(), 1));
  return r;
}

/** trees with modelled leaves, in the places the live view has its simpler ones: a few of each kind, turned and tinted differently */
const grown = new Map();
/** let the grown trees go: they are the largest shapes in a picture */
export const forget = () => grown.clear();
export function plant(v, S, inst, mat, more = {}) {
  const leaf = new T.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.55,
    specularIntensity: 0.5,
    side: T.DoubleSide,
    transmission: 0.42,
    ior: 1.4,
  });
  leaf.thinWall = true;
  const bark = mat(v.M.bark, 'bark');
  const far = 0.03,
    eye = v.cam.position;
  for (const k in v.as.trees) {
    const sp = SPECIES[k],
      bu = /^bush/.test(k),
      own = v.out.inst[k],
      near = more[k],
      q = near ? { m: [...(own?.m || []), ...near.m], c: [...(own?.c || []), ...near.c] } : own;
    if (!q || !(sp || bu)) continue;
    const N = sp === k ? 1 : 2, // the Auckland trees have some 300,000 triangles each, and every copy is turned and stretched anyway
      by = Array.from({ length: N }, () => [[], []]),
      n = q.m.length / 16;
    for (let i = 0; i < n; i++) {
      const m = q.m.slice ? q.m.slice(i * 16, i * 16 + 16) : [],
        d = Math.hypot(m[12] - eye.x, m[14] - eye.z);
      if (bu && d > 170) continue;
      const h = Math.abs(Math.sin(m[12] * 12.9 + m[14] * 78.2) * 43758.5) % 1,
        b = by[(h * N) | 0];
      b[0].push(...m);
      const c = q.c?.slice(i * 3, i * 3 + 3) || [1, 1, 1],
        t = (h * 7) % 1;
      b[1].push(c[0] * (0.85 + t * 0.4), c[1] * (0.92 + t * 0.2), c[2] * (1.1 - t * 0.2));
    }
    by.forEach(([m, c], i) => {
      if (!m.length) return;
      const id = k + i;
      if (!grown.has(id)) grown.set(id, bu ? bush(k, i + 1) : sp === k ? aklTree(k, i + 1) : tree(sp, i + 1));
      const g = grown.get(id),
        c8 = m.length / 16;
      inst(g.b, sp === k ? mat(v.M['bark_' + k], 'bark_' + k) : bark, m, c8, null);
      inst(g.l, leaf, m, c8, c);
    });
  }
}
