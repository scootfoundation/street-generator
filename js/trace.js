// Path-traced still: turns the live scene into plain meshes and materials, lights it with one physical
// sun and sky, and follows light from surface to surface. Needs WebGPU; loaded only when a render starts.
import { signLight } from './signlight.js';
import { SHOP, TRADES, shopCell, roomOf, repaint } from './shops.js';
import { AWAY } from './lapse.js';
import { isCar } from './fleet.js';
import { onRamp } from './ramps.js';
import * as T from 'three';
import { keep } from './keep.js';
import { stage, watch } from './ledger.js';
import { whole } from './whole.js';
import { vivid } from './vivid.js';
import { glint } from './glint.js';
import { dropLive, shrink } from './last-picture.js';
import { BY_DAY, shopPane, wavy } from './window-glass.js';
import { note, steady } from './guides.js';
import { park, shed, fell, handOver, half, release, inBatches, takeTurns, workOnCard } from './spare.js';
import { squeeze } from './rooms.js';
import { beams } from './beams.js';
import { glow, glowing, litRoom, shopRoom, windowRoom, LIT } from './glow.js';
import { surface, wear, plant, step, grime, forget } from './surfaces.js';
import { SPECIES } from './trees.js';
import { regrow } from './around/grove.js';
import { sortLit } from './landmarks/floodlit.js';
import { litWindows, TONES } from './landmarks/windows.js';
import {
  WebGPURenderer,
  WebGPUPathTracer,
  loadDenoiser,
  GenerateMeshBVHWorker,
} from '../vendor/pathtracer.js';

/** share of the air's own light in something d metres away */
const airy = d => 1 - Math.exp(-((d * 0.00004) ** 1.25));
/** landmarks far off take on the colour of the sky low down in the direction of view; there is no air in the traced scene itself */
function haze(S, sky, cam) {
  if (!S.userData.far.length) return;
  const { data: D, width: w, height: h } = sky.image,
    d = cam.getWorldDirection(new T.Vector3()),
    i0 = ((Math.atan2(d.z, d.x) + Math.PI) / 2 / Math.PI) * w,
    row = Math.round(h * (0.5 + 3 / 180)),
    c = [0, 0, 0],
    n = Math.ceil(w / 24);
  for (let i = -n; i <= n; i++) {
    const o = (row * w + ((((Math.round(i0) + i) % w) + w) % w)) * 4;
    for (let k = 0; k < 3; k++) c[k] += D[o + k] / (2 * n + 1);
  }
  for (const [q, f] of S.userData.far) {
    q.emissive.setRGB(...c);
    q.emissiveIntensity = f;
  }
}

/* ---- scene ---- */
/** old window glass is never quite flat or square: each sash leans and bulges by about a degree, so neighbours reflect different things */
function bow(g, c) {
  const p = g.attributes.position,
    n = g.attributes.normal,
    r = k => {
      const s = Math.sin(c * 37.7 + k * 91.3) * 43758.5;
      return s - Math.floor(s) - 0.5;
    };
  for (let i = 0; i < p.count; i++)
    if (n.getZ(i) > 0.9) {
      const up = p.getY(i) > 0.5 ? 1 : 0,
        x = p.getX(i),
        y = p.getY(i) * 2 - up - 0.5,
        a = r(up) * 0.035 + x * r(up + 2) * 0.05 + Math.sin(y * 5 + c) * 0.004,
        b = r(up + 4) * 0.03 + y * r(up + 6) * 0.05 + Math.sin(x * 6 + c) * 0.004,
        l = Math.hypot(a, b, 1);
      n.setXYZ(i, a / l, b / l, 1 / l);
    }
}
/** lit signs: only the faces with a picture on them give off light, not their backs and edges */
function dim(m, S, geo, mat, boards) {
  const k = m.material.name_,
    g = geo(m.geometry),
    u = g.attributes.uv,
    ix = g.index.array,
    on = new Map(), // by how strongly they glow
    off = [],
    mine = boards.filter(b => 'signs_' + b.place === k); // in the order of their corners
  let n = 0;
  for (let i = 0; i < ix.length; i += 3) {
    while (n + 1 < mine.length && mine[n + 1].from <= ix[i]) n++;
    const [a, b, c] = ix.subarray(i, i + 3),
      flat =
        Math.abs(u.getX(a) - u.getX(b)) +
          Math.abs(u.getX(a) - u.getX(c)) +
          Math.abs(u.getY(a) - u.getY(b)) +
          Math.abs(u.getY(a) - u.getY(c)) <
        1e-5;
    const power = flat ? 0 : signLight(mine[n]);
    if (power && !on.has(power)) on.set(power, []);
    (power ? on.get(power) : off).push(a, b, c);
  }
  const part = (l, M) => {
      if (!l.length) return;
      const h = g.clone();
      h.setIndex(new T.BufferAttribute(Uint32Array.from(l), 1));
      S.add(new T.Mesh(h, M));
    },
    face = mat(m.material, k),
    plain = face.clone();
  plain.emissive.set(0, 0, 0);
  plain.emissiveMap = null;
  for (const [power, l] of on) {
    const lit = face.clone();
    lit.emissiveIntensity = LIT.sign * power;
    part(l, lit);
  }
  part(off, plain);
}
const f32 = a => {
  const r = new Float32Array(a.count * a.itemSize);
  for (let i = 0; i < a.count; i++)
    for (let k = 0; k < a.itemSize; k++) r[i * a.itemSize + k] = a.getComponent(i, k);
  return r;
};
let ones = new Float32Array(0);
/** no colour of its own, for so many corners. One list does for every shape: each gets part of it, which spare.js knows not to let go */
const white = n => {
  if (ones.length <= n * 4) ones = new Float32Array(n * 8 + 4).fill(1);
  return ones.subarray(0, n * 4);
};
const lent = new WeakMap();
/** numbers that several shapes have in common, lent in the same way */
const shared = a => {
  if (!lent.has(a)) {
    const all = new Float32Array(a.count * a.itemSize + 1);
    all.set(f32(a));
    lent.set(a, all.subarray(0, -1));
  }
  return lent.get(a);
};
/** the shape of one person part of the way, t, between two of their poses */
function figure(p, f0, f1, t) {
  const V = p.m.v,
    P = p.pt.image.data,
    N = p.nt.image.data,
    at = new Float32Array(V * 3),
    nn = new Float32Array(V * 3);
  for (let j = 0; j < V; j++)
    for (let r = 0; r < 3; r++) {
      const a = P[(f0 * V + j) * 4 + r];
      at[j * 3 + r] = (a + (P[(f1 * V + j) * 4 + r] - a) * t) * 1e-4;
      nn[j * 3 + r] = N[(f0 * V + j) * 4 + r] / 127;
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(at, 3));
  g.setAttribute('normal', new T.BufferAttribute(nn, 3));
  g.setAttribute('uv', new T.BufferAttribute(shared(p.g.attributes.uv), 2));
  g.setAttribute('color', new T.BufferAttribute(white(V), 4));
  g.setIndex(new T.BufferAttribute(Uint32Array.from(p.g.index.array), 1));
  return g;
}
/**
 * long exposure of people: every shape anybody takes while the shutter is open is made once, with room for as many as take it at one
 * moment. pose() then deals them out. The tracer can move shapes quickly but cannot change them part-way.
 */
function moments(v, S, inst, mat) {
  const L = v.lapse,
    fine = L.o.frames,
    shapes = new Map();
  for (let k = 0; k < L.n; k++) {
    L.at(k);
    v.placeMoving();
    for (const c of v.crowd)
      for (let i = 0; i < (c.im?.count || 0); i++) {
        const t = Math.round(c.f.getZ(i) * fine) / fine,
          on = t === 1 ? c.f.getY(i) : c.f.getX(i),
          to = t % 1 ? c.f.getY(i) : on,
          id = [c.p.m.n, on, to, t % 1].join();
        if (!shapes.has(id)) shapes.set(id, { c, on, to, t: t % 1, at: [] });
        (shapes.get(id).at[k] ||= []).push(c.im.instanceMatrix.array.slice(i * 16, i * 16 + 16));
      }
  }
  S.userData.people = [...shapes.values()].map(({ c, on, to, t, at }) => {
    const most = Math.max(...at.filter(Boolean).map(a => a.length));
    return [inst(figure(c.p, on, to, t), mat(c.p.mat, 'p' + c.p.m.n), new Float32Array(most * 16), most), at];
  });
  pose(S, 0);
}
/** everybody as they are at moment k. Spare shapes wait under the street: tiny, as the tracer cannot take one of no size, and apart, as it cannot sort a heap of them */
const SPARE = new T.Matrix4().makeScale(0.001, 0.001, 0.001).elements;
function pose(S, k) {
  let n = 0;
  for (const [q, at] of S.userData.people)
    for (let i = 0; i < q.count; i++, n++) {
      const a = q.instanceMatrix.array;
      a.set(at[k]?.[i] || SPARE, i * 16);
      if (!at[k]?.[i]) a.set([n % 64, -AWAY, n >> 6], i * 16 + 12);
    }
}

/** lite: smaller pictures on surfaces and the live view's simpler trees, for computers short of memory */
export function traceScene(v, tod = 'day', lite = false) {
  v.detail(); // always: a caller may have set v.fine without putting the vehicles back in full
  const S = new T.Scene(),
    M = new Map(),
    G = new Map(),
    tex = new Map(),
    small = new Map();
  const map = t => {
    if (!t) return null;
    if (!tex.has(t)) {
      const c = t.clone();
      if (lite) {
        if (!small.has(t.image)) small.set(t.image, half(t.image));
        c.source = new T.TextureSource(small.get(t.image));
      }
      c.needsUpdate = true;
      tex.set(t, c);
    }
    return tex.get(t);
  };
  const mat = (m, k) => {
    if (!M.has(k)) M.set(k, surface(m, k, map, tex, dark));
    return M.get(k);
  };
  const geo = (g, fn, key = '') => {
    const id = g.uuid + key;
    if (G.has(id)) return G.get(id);
    const r = new T.BufferGeometry();
    for (const k of ['position', 'normal', 'uv', 'color']) {
      const a = g.attributes[k];
      if (a) {
        let d = f32(a),
          n = a.itemSize;
        if (k === 'color' && n === 3) {
          const e = new Float32Array(a.count * 4).fill(1);
          for (let i = 0; i < a.count; i++) e.set(d.subarray(i * 3, i * 3 + 3), i * 4);
          d = e;
          n = 4;
        }
        r.setAttribute(k, new T.BufferAttribute(d, n));
      }
    }
    if (!r.attributes.color)
      r.setAttribute(
        'color',
        new T.BufferAttribute(
          fn ? new Float32Array(r.attributes.position.count * 4).fill(1) : white(r.attributes.position.count), // fn may paint on it
          4,
        ),
      );
    r.setIndex(
      new T.BufferAttribute(
        Uint32Array.from(g.index ? g.index.array : [...Array(g.attributes.position.count).keys()]),
        1,
      ),
    );
    fn?.(r);
    G.set(id, r);
    return r;
  };
  const inst = (g, m, A, n, C) => {
    const q = new T.InstancedMesh(g, m, n);
    q.instanceMatrix.array.set(A.subarray ? A.subarray(0, n * 16) : A);
    if (C)
      q.instanceColor = new T.InstancedBufferAttribute(
        new Float32Array(C.buffer ? C.subarray(0, n * 3) : C),
        3,
      );
    S.add(q);
    return q;
  };
  const from = (S.userData.from = []),
    dark = tod !== 'day',
    bulb = (k, pw = 1) => {
      const id = 'glow' + k + pw;
      if (!M.has(id)) {
        const { color, power } = glow(k, tod, v.S.where.nzKit);
        M.set(
          id,
          new T.MeshPhysicalMaterial({
            color: 0,
            emissive: new T.Color(...color),
            emissiveIntensity: power * pw,
            side: T.FrontSide,
          }),
        );
      }
      return M.get(id);
    },
    lit = new Map(),
    parts = (g, k) => {
      if (!lit.has(g)) lit.set(g, /^(metal2|plain|gloss)$/.test(k) ? glowing(g) : {});
      return Object.entries(lit.get(g));
    };
  const rooms = [],
    unit = k => new T.MeshPhysicalMaterial(k),
    repainted = (t, hue, layer) => {
      // the back or side walls of a shop in its other colours, as the live view works them out in its shader
      if (!hue) return M.get('shopwall');
      const id = 'shopwall' + t + '|' + hue + '|' + layer;
      if (!M.has(id)) {
        const n = SHOP.CELL,
          [x, y] = shopCell(t, layer),
          e = document.createElement('canvas');
        e.width = e.height = n;
        const q = e.getContext('2d', { willReadFrequently: true });
        q.drawImage(v.tx.shops.image, x * n, y * n, n, n, 0, 0, n, n);
        const d = q.getImageData(0, 0, n, n),
          c = new T.Color();
        for (let i = 0; i < d.data.length; i += 4) {
          c.setRGB(d.data[i] / 255, d.data[i + 1] / 255, d.data[i + 2] / 255, T.SRGBColorSpace);
          c.setRGB(...repaint(hue, c.toArray())).convertLinearToSRGB();
          d.data[i] = c.r * 255;
          d.data[i + 1] = c.g * 255;
          d.data[i + 2] = c.b * 255;
        }
        q.putImageData(d, 0, 0);
        const p = new T.CanvasTexture(e);
        p.colorSpace = T.SRGBColorSpace;
        p.wrapS = p.wrapT = T.RepeatWrapping;
        p.repeat.set(SHOP.COLS, SHOP.ROWS);
        M.set(id, unit({ map: p, roughness: 0.8 }));
      }
      return M.get(id);
    },
    // seen from inside only: at a corner, one shop's side wall stands right behind the other shop's glass
    rw = unit({ vertexColors: true, roughness: 0.8, side: T.FrontSide }),
    rl = unit({
      color: 0,
      emissive: new T.Color(1, 0.82, 0.6),
      emissiveIntensity: dark ? LIT.shop : BY_DAY.lamps,
      side: T.FrontSide,
    }),
    pane = shopPane(dark),
    cell3 = windowRoom();
  const trees = !v.plainTrees && !lite,
    own = new Set();
  if (trees)
    for (const k in v.as.trees)
      if (SPECIES[k] || /^bush/.test(k))
        for (const l of ['hi', 'lo']) for (const [g] of v.as.trees[k][l] || []) own.add(g);
  const more = {}; // trees of the surroundings that are near enough to need leaves
  const list = [];
  v.world.traverse(m => {
    if (
      m.isMesh &&
      !m.userData.liveOnly &&
      !own.has(m.geometry) &&
      m.visible &&
      !v.crowd.some(c => c.im === m)
    )
      list.push(m);
  });
  v.signT ||= {};
  const far = (S.userData.far = []);
  const parked = new Set(
    (v.lod || []).filter(l => isCar(l.k)).flatMap(l => [...l.hi, ...l.lo, ...(l.out || [])]),
  );
  for (const m of list) {
    const k = m.material.name_ || 'gnd';
    if (/^mark_/.test(k)) {
      const f = airy(m.userData.far || 0),
        q = surface(m.material, k, map, tex, dark);
      const glows = dark && m.geometry.userData.glow,
        sorted = glows && sortLit(glows, m.geometry.index.array);
      if (dark && /^mark_[wb]$/.test(k)) {
        const a = m.geometry.attributes;
        litWindows(a.position.array, a.normal.array, a.uv.array).forEach((w, t) => {
          if (!w.i.length) return;
          const g = new T.BufferGeometry();
          g.setAttribute('position', new T.Float32BufferAttribute(w.p, 3));
          g.setAttribute('normal', new T.Float32BufferAttribute(w.n, 3));
          g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((w.p.length / 3) * 2), 2));
          g.setIndex(new T.Uint32BufferAttribute(w.i, 1));
          const own = unit({
            color: 0,
            emissive: new T.Color(...TONES[t]),
            emissiveIntensity: 1 - f,
            side: T.FrontSide,
          });
          S.add(new T.Mesh(geo(g), own));
        });
      }
      for (const { index, rgb } of sorted?.lit || []) {
        const g = geo(
          m.geometry,
          r => r.setIndex(new T.BufferAttribute(Uint32Array.from(index), 1)),
          'lit' + index[0],
        );
        S.add(
          new T.Mesh(
            g,
            unit({ color: 0, emissive: new T.Color(...rgb), emissiveIntensity: 1 - f, side: T.FrontSide }),
          ),
        );
      }
      S.add(
        new T.Mesh(
          geo(
            m.geometry,
            r => {
              if (sorted) r.setIndex(new T.BufferAttribute(Uint32Array.from(sorted.rest), 1));
              const c = r.attributes.color;
              for (let i = 0; i < c.count; i++) for (let j = 0; j < 3; j++) c.array[i * 4 + j] *= 1 - f;
            },
            'far',
          ),
          q,
        ),
      );
      far.push([q, f]);
      continue;
    }
    if (!m.isInstancedMesh) {
      if (dark && /^signs_/.test(k)) {
        dim(m, S, geo, mat, v.out.boards || []);
        continue;
      }
      S.add(
        new T.Mesh(
          wear(
            geo(m.geometry),
            k,
            v.cam.position,
            /^(flags|footseal|slab|pavers|plaza|kerb|edge|tactile|service|repair|decal|aklpaint)/.test(k) &&
              v.S.dip
              ? (x, z, y) => onRamp(v.H(x, z), v.S.dip(x, z), y)
              : (x, z) => v.H(x, z),
          ),
          mat(m.material, k),
        ),
      );
      continue;
    }
    const tree = trees && /^tree_/.test(m.userData.around),
      left = tree && regrow(m, v, more),
      n = tree ? left.n : m.count;
    if (!n) continue;
    const A = tree ? left.A : m.instanceMatrix.array,
      C = tree ? left.C : m.instanceColor?.array,
      cell = m.geometry.attributes.aCell;
    for (const [kind, g] of parts(m.geometry, k))
      if (glow(kind, tod).power && !(parked.has(m) && /^(head|tail|cab)$/.test(kind)))
        from.push([inst(geo(g, null, 'glow'), bulb(kind), A, n), A]);
    if (k === 'tint' && C && !m.userData.around) {
      // a very bright copy is a fluorescent tube, but not among the surroundings, where it is a pale tree
      const on = [],
        off = [];
      for (let i = 0; i < n; i++) (C[i * 3] > 1.3 ? on : off).push(i);
      if (on.length) {
        const a = new Float32Array(on.length * 16);
        on.forEach((i, j) => a.set(A.subarray(i * 16, i * 16 + 16), j * 16));
        if (!M.has('tube'))
          M.set(
            'tube',
            unit({
              color: '#eee',
              emissive: new T.Color(1, 0.9, 0.72),
              emissiveIntensity: dark ? LIT.tube * 0.5 : 24,
            }),
          );
        inst(geo(m.geometry), M.get('tube'), a, on.length);
        const b = new Float32Array(off.length * 16),
          c = new Float32Array(off.length * 3);
        off.forEach((i, j) => {
          b.set(A.subarray(i * 16, i * 16 + 16), j * 16);
          c.set(C.subarray(i * 3, i * 3 + 3), j * 3);
        });
        inst(geo(m.geometry), mat(m.material, k), b, off.length, c);
        continue;
      }
    }
    if (!cell) {
      from.push([inst(geo(m.geometry, grime(k), grime(k) ? 'dust' : ''), mat(m.material, k), A, n, C), A]);
      continue;
    }
    const by = new Map(),
      kind = /cell(\d)(true)?/.exec(m.material.customProgramCacheKey?.() || ''),
      N = k === 'shopglass' ? 2 : +(kind?.[1] || 4),
      ink = !!kind?.[2];
    for (let i = 0; i < n; i++) {
      const c = cell.getX(i),
        on = k === 'winglass' ? litRoom(A[i * 16 + 12], A[i * 16 + 13], A[i * 16 + 14], tod) : 0,
        id =
          c +
          (on ? '|lit' + Math.round(on * 3) : '') +
          (ink ? '|' + [...C.subarray(i * 3, i * 3 + 3)].map(x => x.toFixed(3)) : '');
      (by.get(id) || by.set(id, []).get(id)).push(i);
    }
    for (const [id, ix] of by) {
      const c = +String(id).split('|')[0];
      let g = geo(
        m.geometry,
        r => {
          const u = r.attributes.uv;
          for (let i = 0; i < u.count; i++)
            u.setXY(
              i,
              ((c % N) + Math.min(0.99, Math.max(0.01, u.getX(i)))) / N,
              (N - 1 - Math.floor(c / N) + Math.min(0.99, Math.max(0.01, u.getY(i)))) / N,
            );
        },
        'c' + k + c,
      );
      const a = new Float32Array(ix.length * 16),
        cc = ink ? null : C && new Float32Array(ix.length * 3);
      ix.forEach((i, j) => {
        a.set(A.subarray(i * 16, i * 16 + 16), j * 16);
        cc?.set(C.subarray(i * 3, i * 3 + 3), j * 3);
      });
      let q;
      if (ink) {
        const col = id.split('|')[1],
          key = k + id;
        if (!M.has(key)) {
          const i = m.material.map.image,
            e = document.createElement('canvas'),
            sw = i.width / N,
            sh = i.height / N,
            z = Math.min(1, 640 / Math.max(sw, sh)),
            w = (e.width = (sw * z) | 0),
            h = (e.height = (sh * z) | 0),
            x = e.getContext('2d', { willReadFrequently: true });
          x.drawImage(i, (c % N) * sw, Math.floor(c / N) * sh, sw, sh, 0, 0, w, h);
          const im = x.getImageData(0, 0, w, h),
            p = im.data,
            rgb = col.split(',').map(Number),
            lu = rgb[0] * 0.3 + rgb[1] * 0.6 + rgb[2] * 0.1,
            o = new T.Color(...rgb)
              .convertLinearToSRGB()
              .toArray()
              .map(x => x * 255),
            f = lu > 0.3 ? [45, 45, 45] : [246, 244, 235];
          for (let y = 0; y < p.length; y += 4) {
            const t = p[y] / 255;
            const lit = (p[y + 1] / 127.5) ** (1 / 2.2); // raised edges, see drawPlates in auckland-front-props.js
            for (let b = 0; b < 3; b++) p[y + b] = (o[b] + (f[b] - o[b]) * t) * lit;
          }
          x.putImageData(im, 0, 0);
          const t = new T.CanvasTexture(e);
          t.colorSpace = T.SRGBColorSpace;
          M.set(
            key,
            new T.MeshPhysicalMaterial({
              map: t,
              roughness: 0.5,
              side: T.FrontSide,
              ...(dark &&
                k !== 'plaque' && {
                  emissive: new T.Color(1, 1, 1),
                  emissiveMap: t,
                  emissiveIntensity: LIT.sign,
                }),
            }),
          );
        }
        q = M.get(key);
        g = geo(m.geometry);
      } else if (k === 'shopglass') {
        const { t, turned, hue } = roomOf(c),
          { box, lamps, layers } = (rooms[t + 32 * hue] ||= shopRoom(t, hue));
        // most rooms are square and share one shape; the rest are drawn in to fit their building
        const fit = j =>
            v.out.rooms?.find(r => Math.hypot(r.x - a[j * 16 + 12], r.z - a[j * 16 + 14]) < 0.02),
          fits = ix.map((_, j) => fit(j)),
          square = ix.map((_, j) => j).filter(j => !fits[j]),
          one = j => a.subarray(j * 16, j * 16 + 16),
          all = new Float32Array(square.length * 16);
        square.forEach((j, i) => all.set(one(j), i * 16));
        const furnish = (g, m) => {
          if (square.length) inst(g, m, all, square.length);
          fits.forEach((f, j) => f && inst(squeeze(g, f), m, one(j), 1));
        };
        furnish(geo(box, null, 'room'), rw);
        furnish(geo(lamps, null, 'room'), TRADES[t][0] === 'closed' ? rw : rl);
        inst(geo(dark ? m.geometry : wavy(c)), pane, a, ix.length);
        if (!M.has('shopwall')) {
          const p = map(m.material.map);
          p.premultiplyAlpha = false;
          M.set('shopwall', unit({ map: p, roughness: 0.8 }));
          M.set('shopcut', unit({ map: p, roughness: 0.75, alphaTest: 0.5, side: T.DoubleSide }));
        }
        layers.forEach((g, l) =>
          furnish(
            geo(
              g,
              r => {
                if (turned && l < 3) {
                  const u = r.attributes.uv,
                    lo = Math.min(...u.array.filter((_, i) => !(i % 2))),
                    hi = Math.max(...u.array.filter((_, i) => !(i % 2)));
                  for (let i = 0; i < u.count; i++) u.setX(i, lo + hi - u.getX(i));
                }
              },
              'layer' + turned,
            ),
            l % 4 ? M.get('shopcut') : repainted(t, hue, l),
          ),
        );
        continue;
      } else {
        const on = id.split('|lit')[1];
        q = mat(m.material, k);
        if (on) {
          const key = 'room' + on;
          if (!M.has(key)) {
            const e = q.clone();
            e.emissiveMap = q.map;
            e.emissive.set(
              ...[
                [1, 0.5, 0.17],
                [1, 0.58, 0.25],
                [1, 0.66, 0.34],
                [0.95, 0.84, 0.64],
                [1, 0.54, 0.2],
              ][on % 5],
            );
            e.emissiveIntensity = LIT.room * (0.25 + on * 0.3);
            M.set(key, e);
          }
          q = M.get(key);
        }
        if (k === 'winglass' && Math.hypot(a[12] - v.cam.position.x, a[14] - v.cam.position.z) < 1e9) {
          const u = geo(
            cell3,
            r => {
              bow(r, c);
              const u = r.attributes.uv;
              for (let i = 0; i < u.count; i++)
                u.setXY(
                  i,
                  ((c % N) + Math.min(0.99, Math.max(0.01, u.getX(i)))) / N,
                  (N - 1 - Math.floor(c / N) + Math.min(0.99, Math.max(0.01, u.getY(i)))) / N,
                );
            },
            'win' + c,
          );
          if (!M.has(q.uuid)) {
            const e = q.clone();
            e.roughness = 0.015;
            e.metalness = 0;
            e.color.setScalar(dark ? 1 : BY_DAY.room);
            e.ior = 1.85; // two panes reflect about twice as much as one
            // glass as a coat on the picture: a separate pane leaves speckle
            M.set(q.uuid, e);
          }
          inst(u, M.get(q.uuid), a, ix.length, null);
          continue;
        }
      }
      inst(g, q, a, ix.length, cc);
    }
  }
  if (trees) plant(v, S, inst, mat, more);
  beams(v, S, dark);
  if (v.lapse) moments(v, S, inst, mat);
  else
    for (const c of v.crowd) {
      const n = c.im?.count;
      if (!n) continue;
      const A = c.im.instanceMatrix.array,
        pos = new Map(),
        m = mat(c.p.mat, 'p' + c.p.m.n); // everyone in the same pose shares a shape
      for (let i = 0; i < n; i++) {
        const f0 = c.f.getX(i),
          f1 = c.f.getY(i),
          t = Math.round(c.f.getZ(i) * 4) / 4,
          k = f0 + ',' + f1 + ',' + t;
        (pos.get(k) || pos.set(k, []).get(k)).push(i);
      }
      for (const [k, ix] of pos) {
        const [f0, f1, t] = k.split(',').map(Number),
          g = figure(c.p, f0, f1, t);
        const a = new Float32Array(ix.length * 16);
        ix.forEach((i, j) => a.set(A.subarray(i * 16, i * 16 + 16), j * 16));
        from.push([inst(g, m, a, ix.length), A, ix]);
      }
    }
  return S;
}

/** smooth look-up in a small picture */
const tap = ([a, w, h], u, v, k) => {
  const x = Math.min(w - 1.001, Math.max(0, u * w - 0.5)),
    y = Math.min(h - 1.001, Math.max(0, v * h - 0.5)),
    i = x | 0,
    j = y | 0,
    f = x - i,
    g = y - j,
    q = (I, J) => a[(J * w + I) * 3 + k];
  return (q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - g) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * g;
};
/** local exposure: like holding back the sun and opening up the shade when printing a photograph. Follows edges, so there are no halos. */
function even(px, W, H, amount) {
  const E = new Float32Array(W * H).fill(1);
  if (!amount) return E;
  const z = Math.max(1, Math.round(W / 360)),
    w = Math.ceil(W / z),
    h = Math.ceil(H / z),
    I = new Float32Array(w * h),
    lum = i => Math.log2(Math.min(40, px[i] * 0.25 + px[i + 1] * 0.65 + px[i + 2] * 0.1) + 0.004);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let s = 0,
        n = 0;
      for (let j = y * z; j < Math.min(H, y * z + z); j++)
        for (let i = x * z; i < Math.min(W, x * z + z); i++) {
          s += lum((j * W + i) * 4);
          n++;
        }
      I[y * w + x] = s / n;
    }
  const box = (A, r) => {
    const t = new Float32Array(A.length),
      o = new Float32Array(A.length);
    for (let y = 0; y < h; y++) {
      let s = 0,
        n = 0;
      for (let x = -r; x < w; x++) {
        if (x + r < w) {
          s += A[y * w + x + r];
          n++;
        }
        if (x - r - 1 >= 0) {
          s -= A[y * w + x - r - 1];
          n--;
        }
        if (x >= 0) t[y * w + x] = s / n;
      }
    }
    for (let x = 0; x < w; x++) {
      let s = 0,
        n = 0;
      for (let y = -r; y < h; y++) {
        if (y + r < h) {
          s += t[(y + r) * w + x];
          n++;
        }
        if (y - r - 1 >= 0) {
          s -= t[(y - r - 1) * w + x];
          n--;
        }
        if (y >= 0) o[y * w + x] = s / n;
      }
    }
    return o;
  };
  const r = 16,
    m = box(I, r),
    v = box(
      I.map(a => a * a),
      r,
    ),
    a = m.map((q, i) => {
      const d = Math.max(0, v[i] - q * q);
      return d / (d + 0.5);
    }),
    b = m.map((q, i) => q * (1 - a[i])),
    A3 = new Float32Array(w * h * 3),
    ma = box(a, r),
    mb = box(b, r);
  for (let i = 0; i < w * h; i++) {
    A3[i * 3] = ma[i];
    A3[i * 3 + 1] = mb[i];
  }
  let mean = 0;
  for (const q of I) mean += q / I.length;
  const q = [A3, w, h];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x,
        u = (x + 0.5) / W,
        k = (y + 0.5) / H,
        base = tap(q, u, k, 0) * lum(i * 4) + tap(q, u, k, 1);
      E[i] = 2 ** Math.max(-1.6, Math.min(2, (mean - base) * amount));
    }
  return E;
}
/** film response: AgX-like shoulder in scene light, then a little contrast and colour */
function develop(px, W, H, { exposure = 0, tod = 'day', glare = 0.03, local = 0.2, punch = 0.65 } = {}) {
  if (glare) {
    const top = tod === 'day' ? 400 : 90; // light scattered in the lens: each pixel shares a little with its surroundings, more widely from brighter sources
    const L = [[px, W, H, 4]];
    for (let l = 0; l < 7; l++) {
      const [a, w, h, s] = L[l],
        W2 = w >> 1,
        H2 = h >> 1;
      if (W2 < 4 || H2 < 4) break;
      const b = new Float32Array(W2 * H2 * 3);
      for (let y = 0; y < H2; y++)
        for (let x = 0; x < W2; x++) {
          const i = (y * 2 * w + x * 2) * s;
          for (const q of [i, i + s, i + w * s, i + w * s + s]) {
            // held to the limit as a whole, so a warm lamp keeps a warm halo
            const part = Math.min(1, top / Math.max(1e-6, a[q], a[q + 1], a[q + 2])) / 4;
            for (let k = 0; k < 3; k++) b[(y * W2 + x) * 3 + k] += a[q + k] * part;
          }
        }
      L.push([b, W2, H2, 3]);
    }
    let up = null;
    for (let l = L.length - 1; l >= 1; l--) {
      const [b, w, h] = L[l],
        o = new Float32Array(w * h * 3),
        blur = (x, y, k) => {
          let s = 0,
            t = 0;
          for (let j = -1; j <= 1; j++)
            for (let i = -1; i <= 1; i++) {
              const X = Math.min(w - 1, Math.max(0, x + i)),
                Y = Math.min(h - 1, Math.max(0, y + j)),
                e = (2 - Math.abs(i)) * (2 - Math.abs(j));
              s += b[(Y * w + X) * 3 + k] * e;
              t += e;
            }
          return s / t;
        };
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
          for (let k = 0; k < 3; k++) {
            let v = blur(x, y, k);
            if (up) v = v * 0.45 + tap(up, (x + 0.5) / w, (y + 0.5) / h, k) * 0.55;
            o[(y * w + x) * 3 + k] = v;
          }
      up = [o, w, h];
    }
    const q = new Float32Array(px.length);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        for (let k = 0; k < 3; k++) {
          const i = (y * W + x) * 4 + k;
          q[i] = px[i] * (1 - glare) + tap(up, (x + 0.5) / W, (y + 0.5) / H, k) * glare;
        }
    px = q;
  }
  const o = new ImageData(W, H),
    d = o.data,
    M = [
      [0.8424, 0.0784, 0.0792],
      [0.0423, 0.8786, 0.0791],
      [0.0424, 0.0784, 0.8792],
    ],
    I = [
      [1.1969, -0.098, -0.099],
      [-0.0529, 1.1519, -0.0989],
      [-0.053, -0.098, 1.1511],
    ],
    f = x => {
      const a = x * x,
        b = a * a;
      return 15.5 * b * a - 40.14 * b * x + 31.96 * b - 6.868 * a * x + 0.4298 * a + 0.1191 * x - 0.00232;
    },
    c = [0, 0, 0];
  let g0 = 0;
  for (let i = 0; i < W * H; i++)
    g0 += Math.log(
      Math.max(0.004, Math.min(4, px[i * 4] * 0.2126 + px[i * 4 + 1] * 0.7152 + px[i * 4 + 2] * 0.0722)),
    );
  develop.key = Math.exp(g0 / W / H);
  if (!exposure) {
    const [e, k] = { day: [2.3, 0.092], dusk: [2.7, 0.06], night: [3.6, 0.015] }[tod];
    exposure = e * (k / develop.key) ** (tod === 'day' ? 0.82 : 0.35);
    if (tod === 'day') {
      const l = [];
      for (let i = 0; i < W * H; i += 7)
        l.push(px[i * 4] * 0.2126 + px[i * 4 + 1] * 0.7152 + px[i * 4 + 2] * 0.0722);
      l.sort((a, b) => a - b);
      const hi = 1.2 / l[(l.length * 0.9) | 0];
      if (hi < exposure) exposure = hi * (exposure / hi) ** 0.25;
    }
  } // and hold back for sunlit pale walls, which lose their texture near white
  // meter the scene, as a camera does
  develop.exposure = exposure;
  const day = tod === 'day',
    WB = { day: [0.985, 1, 1.05], dusk: [0.93, 1, 1.12], night: [0.97, 1, 1.1] }[tod],
    z = [0, 0, 0],
    E = even(px, W, H, local);
  for (let i = 0; i < W * H; i++) {
    const e = exposure * E[i],
      r = px[i * 4] * e * WB[0],
      g = px[i * 4 + 1] * e,
      b = px[i * 4 + 2] * e * WB[2];
    for (let k = 0; k < 3; k++) {
      const v = Math.max(1e-10, M[k][0] * r + M[k][1] * g + M[k][2] * b);
      c[k] = f(Math.min(1, Math.max(0, (Math.log2(v) + 12.47393) / 16.5)));
    }
    const l = c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
    for (let k = 0; k < 3; k++) c[k] = l + (Math.max(0, c[k]) ** 1.12 - l) * 1.15;
    for (let k = 0; k < 3; k++) {
      let y = Math.min(1, Math.max(0, I[k][0] * c[0] + I[k][1] * c[1] + I[k][2] * c[2]));
      y += punch * 2.6 * y * (1 - y) * (y < 0.36 ? y - 0.36 : (y - 0.36) * (1.1 - 0.45 * y));
      z[k] = y;
    }
    const m = z[0] * 0.2126 + z[1] * 0.7152 + z[2] * 0.0722,
      cool = (day ? 0.014 : 0) * (1 - m) * (1 - m) * m * 6,
      warm = 0.03 * m * m * (1.35 - m),
      gain = day ? vivid(z[0], z[1], z[2], 1 + punch * 0.28) : 0.62 + 0.46 * step(0, 0.4, m);
    for (let k = 0; k < 3; k++)
      d[i * 4 + k] = (m + (z[k] - m) * gain + cool * [-0.3, 0.1, 1][k] + warm * [0.6, 0.1, -1][k]) * 255;
    d[i * 4 + 3] = 255;
  }
  return o;
}

/** builds the tracer's search structures off the page's main thread, several at once */
class BvhWorker extends GenerateMeshBVHWorker {
  getWorker() {
    const w = new Worker(new URL('../vendor/bvh-worker.js', import.meta.url));
    // it sends back copies of what it was given, which have been read by the time this runs
    w.addEventListener('message', ({ data }) => {
      if (data.serialized)
        setTimeout(() => {
          release(data.position?.buffer);
          release(data.serialized.index?.buffer);
        });
    });
    return w;
  }
  async getFallbackWorker() {
    return this.getWorker();
  }
}

/** can this browser path trace? */
export const able = async () => {
  try {
    const a = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
    return !!a && !a.info?.isFallbackAdapter;
  } catch {
    return false;
  }
};

/** put everything that moves where the live view has it now */
function follow(S, far = 4) {
  let c = 0;
  for (const [q, A, ix] of S.userData.from) {
    const a = q.instanceMatrix.array;
    for (let j = 0; j < q.count; j++) {
      const o = (ix ? ix[j] : j) * 16,
        p = j * 16,
        dx = A[o + 12] - a[p + 12],
        dy = A[o + 13] - a[p + 13],
        dz = A[o + 14] - a[p + 14],
        d = dx * dx + dy * dy + dz * dz;
      if (d && d < far) {
        for (let k = 0; k < 16; k++) a[p + k] = A[o + k];
        c++;
      }
    }
  }
  return c;
}

/** shutter: seconds the camera stays open. Anything moving is caught at `steps` moments through it, so it blurs by how far it really travelled. */
export async function trace(v, o) {
  const card = { things: [] };
  card.free = () => {
    for (const q of card.things.splice(0)) q.dispose();
    card.device?.destroy?.();
    card.device = null;
  };
  try {
    return await draw(v, o, card);
  } finally {
    card.free(); // also when it fails, so that a second try has the whole card
  }
}
async function draw(
  v,
  {
    width: W,
    height: H,
    samples = 64,
    shutter = 0,
    steps = 12,
    on,
    light = {},
    tod = v.S.st.tod || 'day',
    exposure = 0,
    budget = 0,
    secs = 1e9,
    denoise = true,
    lite = false,
    native = null, // the native app draws it: see native.js
    once = false, // nobody needs the street again after this picture, so it can go as soon as it has been read
    stop,
  },
  card,
) {
  const t0 = performance.now(),
    ad = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }),
    requiredLimits = {};
  for (const k of [
    'maxStorageBufferBindingSize',
    'maxBufferSize',
    'maxTextureDimension2D',
    'maxStorageBuffersPerShaderStage',
    'maxComputeWorkgroupStorageSize',
    'maxComputeInvocationsPerWorkgroup',
  ])
    requiredLimits[k] = ad.limits[k]; // the default limits are too small for a whole street
  const R = new WebGPURenderer({
    canvas: new OffscreenCanvas(4, 4),
    antialias: false,
    trackTimestamp: true,
    powerPreference: 'high-performance',
    requiredLimits,
  });
  await R.init();
  watch(R.backend.device);
  workOnCard(R);
  takeTurns(R.backend.device);
  stage('start');
  card.device = R.backend.device;
  card.things.push(R);
  let lost = '';
  R.backend.device.lost.then(i => {
    lost ||= i.message || i.reason || 'lost';
  });
  R.backend.device.addEventListener('uncapturederror', e => {
    lost ||= e.error.message;
  }); // a failed step would otherwise leave a black picture
  park(v);
  const air = v.skyAt(tod, light);
  const lit = native?.sky(air, v.cam, W / H); // the app draws it meanwhile
  const S = traceScene(v, tod, lite);
  if (once) dropLive(v, S);
  await lit;
  S.environment = air.light();
  haze(S, S.environment, v.cam);
  R.setClearColor(0, 0);
  const t9 = performance.now();
  S.updateMatrixWorld(true);
  const cam = v.cam.clone();
  cam.aspect = W / H;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  const t1 = performance.now();
  stage('street made into plain shapes');
  const few = v.lapse ? v.lapse.n : shutter ? Math.min(steps, samples) : 1,
    per = Math.ceil(samples / few),
    N = v.lapse ? Math.ceil(samples / per) : few,
    P = new WebGPUPathTracer(R),
    rt = new T.RenderTarget(W, H, { type: T.FloatType, depthBuffer: false }),
    F = W * H * 4,
    sum = [0, 1, 2].map(() => new Float32Array(F)),
    half = [1, 2].map(() => new Float32Array(W * H));
  Object.assign(P, {
    maxBounces: 5,
    clampIndirect: 6,
    minSamples: 0,
    renderDelay: 0,
    fadeDuration: 0,
    dynamicLowRes: false,
    maxSamples: per,
    synchronizeRenderSize: false,
    renderToCanvas: false,
  });
  if (budget) {
    P.adaptiveFrameBudget = false;
    P.frameBudget = budget;
  }
  card.things.unshift(P, rt);
  P.setSize(W, H);
  P.setDenoiser({
    useAuxiliaryBuffers: true,
    complete: true,
    running: false,
    texture: null,
    init() {},
    reset() {},
    update() {},
    addEventListener() {},
    removeEventListener() {},
  }); // keeps surface colour and direction for our own denoise at the end
  P.transmissiveBackground = 0;
  P.setBVHWorker(native ? native.boxes() : BvhWorker);
  native?.watch(P);
  const still = N === 1 && !v.lapse;
  shed(S);
  forget(); // the trees are let go too, and grown again for the next picture
  const pictures = inBatches(R, P, once ? shrink : null, native ? 1e12 : undefined);
  await P.setScene(S, cam);
  stage('search trees built and packed');
  if (!still && !native) keep(P);
  fell(S, P);
  await pictures();
  stage('surface pictures on the card');
  const moment = f => {
    pose(S, f);
    v.lapse.at(f);
    v.placeMoving();
    follow(S, 1e9);
    native ? native.placed(P, S) : P.updateTransforms();
  };
  if (native) return native.take(R, P, { air, cam, N, moment });
  const carry = await handOver(R, P);
  // in a long exposure only people move, and nobody carries a light, so the list of lights need not be made again at every moment
  if (v.lapse) P._updateEmissiveTriangles = () => {};
  stage('shapes on the card, compiling next');
  const t2 = performance.now(),
    read = async (i, k, mark) => {
      const p = await R.readRenderTargetPixelsAsync(rt, 0, 0, W, H),
        s = sum[i];
      if (k) for (let j = 0; j < F; j++) s[j] += p[j] * k;
      if (mark) note(half[i - 1], p, mark);
      release(p.buffer);
    };
  /** the colour and direction of what each pixel shows. mark: how much of it goes into the halfway mark, see guides.js */
  const guides = async (k, mark) => {
    const set = R.setRenderTarget;
    for (const [i, b] of [
      [1, 'albedo'],
      [2, 'normal'],
    ]) {
      R.setRenderTarget = (q, ...a) => set.call(R, q || rt, ...a); // the library only draws these to the screen
      P.renderAuxBuffer(b);
      R.setRenderTarget = set;
      await read(i, k, mark);
    }
    R.setRenderTarget(null);
  };
  let last = 0;
  let marked = 0; // how many moments, or what share of a single one, are in the halfway mark
  let done = 0,
    moved = 0,
    late = false;
  let step0 = 0;
  if (N > 1) Object.defineProperty(P._pathTracer, 'globalSeed', { get: () => step0, set() {} }); // otherwise every moment of the shutter repeats the same random samples
  for (let f = 0; f < N && !late; f++) {
    step0 = f;
    if (f && !v.lapse) {
      v.sim.step(shutter / (N - 1));
      v.placeMoving();
      moved = follow(S);
      P.updateTransforms();
      carry();
      P.reset();
    }
    if (v.lapse) {
      moment(f);
      carry();
      P.reset();
    }
    let n = 0,
      k = 0;
    while (n < per) {
      if (lost) throw Error('graphics card stopped: ' + lost);
      if (stop?.() || performance.now() - t2 > secs * 1000) {
        late = true;
        break;
      }
      P.renderSample();
      await new Promise(f => setTimeout(f));
      if (!(k++ % (N === 1 && !marked ? 2 : 6))) {
        await R.backend.device.queue.onSubmittedWorkDone();
        const s = await P.getSampleCountsAsync();
        if (!n && s.min) stage('first sample of moment ' + (f + 1));
        n = s.min || 0;
        if (N === 1 && !marked && n >= per / 2 && n < per) {
          await guides(0, 1);
          marked = s.avg;
        }
        last = s.avg;
        on?.((f + Math.min(1, s.avg / per)) / N, {
          compiling: P.compiling,
          n: s.avg,
          f,
          moved,
          secs: (performance.now() - t2) / 1000,
        });
      }
    }
    if (late && f) break;
    P.renderTo(rt, { output: 'accumulated' });
    await read(0, 1);
    await guides(1, N > 1 && f % 2 === 0 ? 1 : 0);
    done++;
    if (N > 1 && f % 2 === 0) marked++;
  }
  for (const s of sum) for (let j = 0; j < F; j++) s[j] /= done;
  const bad = whole(sum, W, H);
  if (bad)
    console.warn(`${bad} pixels came out as no number at all, and were filled in from those beside them`);
  let share = 0;
  if (N === 1) share = marked / last;
  else if (marked) {
    share = marked / done;
    for (const h of half) for (let i = 0; i < h.length; i++) h[i] /= marked;
  }
  const t3 = performance.now();
  stage('traced');
  if (lost) throw Error('graphics card stopped: ' + lost);
  const sky = air.seen(cam, W, H);
  // cleaning up needs a good deal of the card itself, so the street goes first
  card.free();
  stage('card cleared');
  let px = sum[0];
  if (denoise) {
    const d = await loadDenoiser(new URL('../vendor/denoise.tza', import.meta.url), { hdr: true }),
      im = data => ({ data, width: W, height: H });
    px = (
      await d.denoise({
        color: im(sum[0]),
        albedo: im(steady(sum[1], half[0], W, H, share)),
        normal: im(steady(sum[2], half[1], W, H, share)),
      })
    ).output.data;
    d.dispose();
    // the denoiser shifts the colour of very bright lamps and dims the sun's reflections to a fifth. Neither is grainy: take those as traced, but
    // not stray bright specks, which it has removed
    for (let i = 0; i < F; i += 4) {
      const a = sum[0];
      if (
        (tod === 'day' ? a[i + 1] : Math.min(a[i], a[i + 1], a[i + 2])) > 60 &&
        Math.max(px[i], px[i + 1], px[i + 2]) > 30
      )
        for (let c = 0; c < 3; c++) px[i + c] = a[i + c];
    }
  }
  if (tod === 'day') glint(px, W, H, cam.view?.enabled ? cam.view.fullWidth : W);
  let street = 0; // how much of the picture is street, not sky, from 0 to 1
  {
    const a = sum[0],
      b = sky;
    for (let i = 3; i < F; i += 4) street += Math.min(1, a[i]) / (W * H);
    for (let i = 0; i < F; i += 4) {
      const k = 1 - Math.min(1, a[i + 3]);
      if (k > 0) for (let c = 0; c < 3; c++) px[i + c] += b[i + c] * k;
    }
  } // the sky behind the street, drawn sharp instead of traced
  return {
    px,
    bad,
    street,
    image: develop(px, W, H, {
      exposure,
      tod,
      glare: tod === 'day' ? 0.02 : 0.06,
      local: { day: 0.2, dusk: 0.12, night: 0.2 }[tod],
    }),
    develop,
    exposure: develop.exposure, // what it settled on, so that the other picture of a pair can share it
    times: [t1 - t0, t2 - t1, t3 - t2, performance.now() - t3],
  };
}
