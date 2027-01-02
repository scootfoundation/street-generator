// The files the 3D view needs, fetched and opened once.
import * as T from 'three';
import { loadBuses, loadCars } from '../carmodels.js';
import { whileWaiting } from '../early.js';
import { reachOf } from '../figures.js';
import { getFile, keepTrying } from '../keep-trying.js';
import { FRAMES, addPoses } from '../poses.js';
import { loadSignFonts } from '../signs.js';
import { skinsReady, startSkins } from '../skinahead.js';
import { raiseSet } from '../tables.js';
import { openPack } from '../unpack.js';
import { inOtherClothes, inUniform } from '../wardrobe.js';

const A = 'assets/';
let pack,
  onpack = () => {};
const get = async (f, kind) => {
  if (!kind) return (await (pack ||= getFile(A + 'models.bin', r => openPack(r, s => onpack(s)))))[f];
  return getFile(A + f, r => (kind === 'json' ? r.json() : r.text()));
};

export async function loadAssets(progress) {
  const signFonts = loadSignFonts();
  let share = 0,
    done = 0;
  onpack = s => {
    share = s;
    tick(0);
  };
  const tick = (n = 1) => {
    done += n;
    progress(share * 0.7 + (done / total) * 0.3);
  };
  let total = 50;
  get('cafe.bin').catch(() => {}); // start the biggest download first
  const [people, trees, cafe, cafeLo] = await Promise.all(
    ['people', 'trees', 'cafe', 'cafe_lo'].map(f => get(f + '.json', 'json')),
  );
  total = people.length + trees.length + 3;
  const TL = new T.TextureLoader();
  const tex = async (f, flip = true, srgb = true) => {
    const t = await keepTrying(() => TL.loadAsync(A + f));
    t.flipY = flip;
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const shrunk = (a, by) => {
    const r = new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) r[i] = a[i] / by;
    return r;
  };
  const part = (buf, o, q) => {
    const pad = n => n + ((4 - (n % 4)) % 4),
      g = new T.BufferGeometry(),
      big = q.v > 65535,
      ix = new (big ? Uint32Array : Uint16Array)(buf, o, q.i);
    o = pad(o + ix.byteLength);
    const p = shrunk(new Int16Array(buf, o, q.v * 3), 1000);
    o = pad(o + q.v * 6);
    const n = new Int8Array(buf, o, q.v * 3);
    o = pad(o + q.v * 3);
    const u = shrunk(new Int16Array(buf, o, q.v * 2), 2048);
    o += q.v * 4;
    g.setIndex(new T.BufferAttribute(ix, 1));
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    g.setAttribute('normal', new T.BufferAttribute(n, 3, true));
    g.setAttribute('uv', new T.BufferAttribute(u, 2));
    return [g, o];
  };
  const out = { people: [], trees: {}, cafe: [] };
  let scansHere,
    allHere = false;
  const scans = new Promise(r => (scansHere = r));
  startSkins();
  whileWaiting(out, scans, () => allHere).catch(e => console.error(e));
  await Promise.all([
    loadCars().then(cars => (out.cars = cars)),
    loadBuses().then(buses => (out.buses = buses)),
    ...people.map(async m => {
      const [b, t] = await Promise.all([get(m.n + '.bin'), tex(m.n + '.webp', false)]);
      let o = 0;
      const ix = new Uint16Array(b, 0, m.i);
      o = m.i * 2 + (m.i % 2 ? 2 : 0);
      const uv = new Uint16Array(b, o, m.v * 2);
      o += m.v * 4;
      const P = new Int16Array(b, o, m.v * m.f * 3);
      o += m.v * m.f * 6;
      const N = new Int8Array(b, o, m.v * m.f * 3),
        pd = new Float32Array(m.v * FRAMES * 4),
        nd = new Int8Array(m.v * FRAMES * 4); // the walk was recorded moving forwards: take that travel out, or people surge ahead and snap back every cycle
      const mz = f => {
          let s = 0,
            n = 0;
          for (let i = f * m.v * 3; i < (f + 1) * m.v * 3; i += 3)
            if (P[i + 1] > m.h * 5500) {
              s += P[i + 2];
              n++;
            }
          return s / n / 10000;
        },
        go = (mz(11) - mz(0)) / 11;
      m.step = go * 12;
      for (let i = 0; i < m.v * m.f; i++) {
        const f = (i / m.v) | 0;
        for (let k = 0; k < 3; k++) {
          pd[i * 4 + k] = P[i * 3 + k] / 10000 - (k === 2 && f < 12 ? go * f : 0);
          nd[i * 4 + k] = N[i * 3 + k];
        }
      }
      m.hold = addPoses(pd, nd, m.v, m.h);
      m.reach = reachOf(pd, m.v);
      const tenths = new Int16Array(pd.length); // of a millimetre
      for (let i = 0; i < pd.length; i++) tenths[i] = pd[i] * 1e4;
      const first = new Float32Array(m.v * 3);
      for (let i = 0; i < m.v; i++) for (let k = 0; k < 3; k++) first[i * 3 + k] = pd[i * 4 + k];
      const pt = new T.DataTexture(tenths, m.v, FRAMES, T.RGBAIntegerFormat, T.ShortType);
      pt.internalFormat = 'RGBA16I';
      const nt = new T.DataTexture(nd, m.v, FRAMES, T.RGBAFormat, T.ByteType);
      nt.internalFormat = 'RGBA8_SNORM';
      pt.needsUpdate = nt.needsUpdate = true;
      const g = new T.BufferGeometry();
      g.setIndex(new T.BufferAttribute(ix, 1));
      g.setAttribute('uv', new T.BufferAttribute(uv, 2, true));
      g.setAttribute('position', new T.BufferAttribute(first, 3));
      g.setAttribute('normal', new T.BufferAttribute(new Float32Array(m.v * 3).fill(0.5), 3));
      out.people.push({ m, g, pt, nt, t });
      tick();
    }),
    ...trees.map(async q => {
      const b = await get(q.n + '.bin');
      const [g, o] = part(b, 0, q.b),
        [l] = part(b, o, q.l);
      out.trees[q.n] = { b: g, l, leaf: q.leaf };
      tick();
    }),
    (async () => {
      const b = await get('cafe.bin');
      let o = 0;
      for (const q of cafe) {
        const [g, e] = part(b, o, q);
        o = e;
        raiseSet(g.attributes.position, g.attributes.normal);
        const lo = g.clone();
        lo.setIndex(cafeLo[out.cafe.length]);
        out.cafe.push({ g, lo, k: /chair/.test(q.m) ? 'chair' : 'table' });
      }
      tick();
    })(),
    (async () => {
      const leaf = async k => (out['leaf_' + k] = await tex('leaf_' + k + '.webp'));
      await Promise.all([...['ash', 'oak', 'aspen'].map(leaf), tex('bark.jpg').then(t => (out.bark = t))]);
      tick();
    })(),
    (async () => {
      const surfaces = [
        ['brick', 1],
        ['brick_n', 0],
        ['brick_r', 1],
        ['brick_r_n', 0],
        ['brick_w', 1],
        ['brick_w_n', 0],
        ['road', 1],
        ['flags', 1],
        ['plaza', 1],
        ['pavers', 1],
        ['plaster_n', 0],
        ['conc', 1],
        ['cafe_chair', 1],
        ['cafe_table', 1],
      ];
      await Promise.all(
        surfaces.map(async ([k, s]) => {
          const t = (out[k] = await tex(k + '.jpg', !/cafe/.test(k), !!s));
          t.wrapS = t.wrapT = T.RepeatWrapping;
          t.anisotropy = 8;
        }),
      );
      for (const [k, m] of [
        ['brick', 2.25],
        ['brick_r', 1.5],
        ['brick_w', 2.15],
      ]) {
        out[k].repeat.set(1 / m, 1 / m);
        out[k + '_n'].repeat.set(1 / m, 1 / m);
      }
      for (const [k, m] of [
        ['road', 8],
        ['flags', 6],
        ['plaza', 2.4],
        ['pavers', 2.4],
      ])
        out[k].repeat.set(1 / m, 1 / m);
      out.plaster_n.repeat.set(0.6, 0.6);
      scansHere();
      tick();
    })(),
  ]);
  allHere = true;
  performance.mark('street: files read');
  await skinsReady();
  out.people.sort((a, b) => (a.m.n < b.m.n ? -1 : 1));
  const redrawn = (canvas, like) => {
    const t = new T.CanvasTexture(canvas);
    t.flipY = like.flipY;
    t.colorSpace = like.colorSpace;
    t.anisotropy = like.anisotropy;
    return t;
  };
  out.people.push(...inOtherClothes(out.people, redrawn), ...inUniform(out.people, redrawn));
  await signFonts;
  return out;
}
