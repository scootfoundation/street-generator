// Hands a street to the native app's renderer (native/). The browser's path tracer gets everything ready as it does for a
// picture, and what it would have put on the graphics card goes to the app instead: shapes, surfaces, lights, and its program.
// A browser on its own never loads this.
import { MeshBVH, EnergyTexture } from '../vendor/pathtracer.js';
import { NOISE } from './sky.js';
import { release } from './spare.js';

const PIECE = 2 ** 25;
const BYTES = { rgba8unorm: 4, 'rgba8unorm-srgb': 4, rgba32float: 16, rgba32uint: 16, rg32uint: 8, rgba16float: 8, r32float: 4, r32uint: 4, r16float: 2, r8unorm: 1, rg16float: 4, rg32float: 8 };
const MINE = /auxTarget|globalSeed/; // both words are in the tracing program and no other
const ALSO = /maxTransparentBounces/;

/** all there is to say about a sky, for a renderer that draws it itself: see native/tracer/src/sky.rs. Returns what packs it, with more words */
export function describe(sky, mode, cam) {
  const size = { width: 2, height: 2, scissor: { set() {} } };
  const { pass, keep } = sky; // what it is told is set by draw(), which here draws nothing
  sky.pass = sky.keep = () => {};
  sky.draw(size, mode, 1, cam);
  Object.assign(sky, { pass, keep });
  const { u, m } = sky;
  const values = [];
  for (const [, kind, names] of m.fragmentShader.matchAll(/uniform (\w+) ([^;]+);/g)) {
    if (kind.startsWith('sampler')) continue;
    for (const n of names.split(',')) {
      const { value } = u[n.trim()];
      values.push(...(value.toArray ? value.toArray() : [value]));
    }
  }
  const { width, height, data } = u.C.value.image;
  return more => new Blob([`${JSON.stringify({ mode, code: m.fragmentShader, values, aw: width, ah: height, noise: sky.noise.width, grow: NOISE, ...more })}\n`, data]);
}

/** has the app draw the sky that lights the street, which a browser without a graphics card does slowly. ask: sends it, and gives what comes back */
export async function skyFrom(sky, ask) {
  const w = globalThis.skyWidth || 2048;
  const a = new Float32Array(await ask(describe(sky, 1)({ w, h: w / 2 })));
  const { draw, read } = sky;
  sky.draw = () => {};
  sky.read = () => {
    Object.assign(sky, { draw, read });
    return a;
  };
}

/** to: sends the app one piece: to(name, bytes, isMore). own: the app also draws the sky, and this has it draw the light from it */
export function handOver(to, own) {
  let sheet = null; // how large the one is that all the surfaces' pictures go on
  let program = null;
  let groups = [];
  let taken = null;
  let energy = null;
  const undo = [];
  let movers = null;
  let back = null;
  const sent = { bytes: 0 };

  const send = async (name, a) => {
    const u = typeof a === 'string' ? new TextEncoder().encode(a) : new Uint8Array(a.buffer ?? a, a.byteOffset ?? 0, a.byteLength);
    sent.bytes += u.length;
    for (let i = 0; i < u.length || !i; i += PIECE) await to(name, new Blob([u.subarray(i, i + PIECE)]), i > 0); // as a Blob it goes 7 times as quickly
  };

  /** stands in for a method for now, until take() is done */
  const wrap = (C, k, f) => {
    const was = C.prototype[k];
    C.prototype[k] = function (...a) {
      return f.call(this, was, ...a);
    };
    undo.push(() => (C.prototype[k] = was));
  };

  return {
    /** the card's hardware makes its own search trees, so here each shape only gets a token one */
    boxes: () =>
      class {
        async generate(geometry, options) {
          return new MeshBVH(geometry, { ...options, strategy: 0, targetLeafSize: 50000, onProgress: null });
        }
        dispose() {}
      },

    /** from before the program is written until it has been: notes what is made for the card */
    watch(P) {
      P.useMegakernel(true); // the whole tracer as one program
      P.maxBounces = 5; // which that puts back to 15
      // the surfaces' pictures go straight to the app, which puts them on one sheet
      const s = P.getShadingModel().textureAtlas;
      const size = s.renderTarget.setSize;
      s.renderTarget.setSize = function (w, h, layers) {
        sheet = { w, h, layers, of: this };
        size.call(this, 4, 4, layers); // the card need not hold it
      };
      const pen = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
      const plain = ({ image: i }, w, h) => {
        if (i.data?.length === w * h * 4) return i.data;
        if (i.getContext && i.width === w && i.height === h) return i.getContext('2d').getImageData(0, 0, w, h).data;
        Object.assign(pen.canvas, { width: w, height: h });
        pen.drawImage(i, 0, 0, w, h);
        return pen.getImageData(0, 0, w, h).data;
      };
      s._renderTextures = (_, pictures, places) =>
        Promise.all(
          pictures.map((p, i) => {
            const { x, y, w, h, page } = places[i];
            const { w: W, h: H, layers } = sheet;
            sent.bytes += w * h * 4;
            return to('pictures', new Blob([JSON.stringify({ w: W, h: H, layers, at: { x, y, w, h, page, flip: p.flipY } }) + '\n', plain(p, w, h)]), false);
          }),
        );
      // how much light rough surfaces lose is the same for every street, and the renderer has it: see energy.bin
      wrap(EnergyTexture, 'generate', function (was) {
        energy = this;
        return was.call(this, { compute() {} });
      });
      const read = { COPY_SRC: 4 };
      wrap(GPUDevice, 'createTexture', function (was, d) {
        return was.call(this, { ...d, usage: d.usage | GPUTextureUsage.COPY_SRC });
      });
      wrap(GPUDevice, 'createBuffer', function (was, d) {
        const mapped = d.usage & (GPUBufferUsage.MAP_READ | GPUBufferUsage.MAP_WRITE);
        return was.call(this, mapped ? d : { ...d, usage: d.usage | read.COPY_SRC });
      });
      wrap(GPUTexture, 'createView', function (was, d) {
        return Object.assign(was.call(this, d), { of: this, d: { ...d } });
      });
      wrap(GPUDevice, 'createSampler', function (was, d) {
        return Object.assign(was.call(this, d), { d: { ...d } });
      });
      wrap(GPUDevice, 'createBindGroup', function (was, d) {
        const entries = [...d.entries].map(e => ({ binding: e.binding, resource: e.resource.buffer ? { buffer: e.resource.buffer, offset: e.resource.offset } : e.resource }));
        return Object.assign(was.call(this, d), { entries });
      });
      wrap(GPUDevice, 'createShaderModule', function (was, d) {
        if (globalThis.nativeSay) console.log('module', d.code.length, MINE.test(d.code), ALSO.test(d.code));
        if (!MINE.test(d.code) || !ALSO.test(d.code)) return was.call(this, d);
        program = d.code;
        // never run here, so the browser is spared compiling it
        const blank = was.call(this, { code: '@compute @workgroup_size(1) fn main() {}' });
        blank.ours = true;
        return blank;
      });
      // the device has its own way of making programs by now, see takeTurns() in spare.js
      const device = P._renderer.backend.device;
      for (const k of ['createComputePipeline', 'createComputePipelineAsync']) {
        const own = Object.hasOwn(device, k);
        const was = device[k];
        device[k] = d => {
          const { ours } = d.compute.module; // three.js clears its list as soon as it has asked
          const r = was.call(device, ours ? { layout: d.layout, compute: { module: d.compute.module, entryPoint: 'main' } } : d);
          const note = p => Object.assign(p, { ours });
          return r.then ? r.then(note) : note(r);
        };
        undo.push(() => (own ? (device[k] = was) : delete device[k]));
      }
      let now = null;
      wrap(GPUCommandEncoder, 'beginComputePass', function (was, ...a) {
        groups = [];
        return was.call(this, ...a);
      });
      wrap(GPUComputePassEncoder, 'setPipeline', function (was, p) {
        now = p;
        return was.call(this, p);
      });
      wrap(GPUComputePassEncoder, 'setBindGroup', function (was, i, g, ...a) {
        groups[i] = g;
        return was.call(this, i, g, ...a);
      });
      wrap(GPUComputePassEncoder, 'dispatchWorkgroups', function (was, ...a) {
        if (now?.ours) taken ||= [...groups];
        return was.call(this, ...a);
      });
    },

    /** gives the browser its own methods back, also when the street was given up half way */
    close: () => undo.splice(0).reverse().forEach(f => f()),

    /** before the sky is asked for its light */
    async sky(air, cam, aspect) {
      if (!own) return;
      // what the camera sees of it can be drawn while the rest is made ready
      const c = cam.clone();
      c.aspect = aspect;
      c.updateMatrixWorld(true);
      const seen = describe(air, 2, c)();
      await own(air);
      await to('sky.about', seen, false);
    },

    /** after people have moved: only what they are made of is worked out again */
    placed(P, S) {
      const b = P._bvhData;
      if (!movers) {
        const who = new Set([...S.userData.people, ...S.userData.from].map(([q]) => q));
        movers = [...b._getTransformMap(b.bvh).values()].filter(o => who.has(o.object));
        back = b.bvh.matrixWorld.clone().invert();
      }
      const { buffer } = b.storage.objects.proxyNode.value.array;
      for (const o of movers) b.writeObjectRecord(o, back, o.objectIndex, buffer);
    },

    /** everything the tracer has made ready, sent to the app. moment(k) puts people where they are at each of N */
    async take(R, P, { air, cam, N, moment, tod }) {
      const t0 = performance.now();
      const times = {};
      const lap = name => (times[name] = Math.round(performance.now() - t0));
      const device = R.backend.device;
      const { storage } = P._bvhData;
      const info = P._bvhData.getAllObjectInfo().map(o => [o.indexOffset, o.attributesOffset, o.primitiveOffset, o.primitiveCount]);

      // the shapes go straight from here, and the card never sees them
      const geometry = storage.geometry.proxyNode.value;
      const nodes = storage.nodes.proxyNode.value;
      await send('geometry', geometry.array);
      release(geometry.array.buffer);
      geometry.array = new geometry.array.constructor(geometry.itemSize * 16);
      nodes.array = new nodes.array.constructor(nodes.itemSize * 16);
      lap('shapes');

      if (!own) {
        // the sky all round, lowest row first
        const w = globalThis.nativeSky || 4096;
        const rt = air.target(w, w / 2);
        air.draw(rt, 1, 2);
        const a = air.read(rt);
        rt.dispose();
        await send('sky', a);
      }
      lap('sky');

      const until = performance.now() + 120000;
      while (!taken && performance.now() < until) {
        P.renderSample();
        await new Promise(f => setTimeout(f, 5));
      }
      if (!taken) throw Error(`The tracing program never ran${program ? '' : ', and was never written'}`);
      lap('program');
      await send('program', program);

      const read = async (size, copy) => {
        const b = device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
        const e = device.createCommandEncoder();
        copy(e, b);
        device.queue.submit([e.finish()]);
        await b.mapAsync(GPUMapMode.READ);
        const a = b.getMappedRange();
        return [a, () => b.destroy()];
      };
      const list = [];
      const shapes = R.backend.get(geometry).buffer;
      const trees = R.backend.get(nodes).buffer;
      for (const { binding, resource: r } of taken[0].entries) {
        const it = { binding };
        list.push(it);
        if (r.buffer) {
          it.kind = 'buffer';
          it.file = r.buffer === shapes ? 'geometry' : `b${binding}`;
          if (r.buffer === shapes || r.buffer === trees) continue;
          const [a, done] = await read(r.buffer.size, (c, b) => c.copyBufferToBuffer(r.buffer, 0, b, 0, r.buffer.size));
          await send(it.file, a);
          done();
        } else if (r.of || r instanceof GPUTexture) {
          const t = r.of || r;
          Object.assign(it, { kind: 'texture', format: t.format, w: t.width, h: t.height, layers: t.depthOrArrayLayers, volume: t.dimension === '3d' });
          if (new RegExp(`@binding\\( ${binding} \\)[^;]*texture_storage`).test(program)) continue; // a sheet of the picture itself
          if (energy && R.backend.get(energy).texture === t) {
            it.file = 'energy';
            continue;
          }
          it.file = `t${binding}`;
          if (R.backend.get(sheet.of.texture).texture === t) {
            Object.assign(it, { file: 'sheet', w: sheet.w, h: sheet.h, layers: sheet.layers });
            continue;
          }
          const wide = t.width * BYTES[t.format];
          const row = Math.ceil(wide / 256) * 256;
          for (let l = 0; l < t.depthOrArrayLayers; l++) {
            const [a, done] = await read(row * t.height, (c, b) => c.copyTextureToBuffer({ texture: t, origin: [0, 0, l] }, { buffer: b, bytesPerRow: row }, [t.width, t.height]));
            let d = new Uint8Array(a);
            if (row !== wide) {
              const packed = new Uint8Array(wide * t.height);
              for (let y = 0; y < t.height; y++) packed.set(d.subarray(y * row, y * row + wide), y * wide);
              d = packed;
            }
            sent.bytes += d.length;
            for (let i = 0; i < d.length; i += PIECE) await to(it.file, new Blob([d.subarray(i, i + PIECE)]), l > 0 || i > 0);
            done();
          }
        } else Object.assign(it, { kind: 'sampler', d: r.d });
        lap(it.file || `s${binding}`);
      }
      this.close();
      // only what differs from the first moment: which number, and what it is now
      const { array: a } = storage.objects.proxyNode.value;
      const now = new Uint32Array(a.buffer, a.byteOffset, a.length);
      const first = now.slice();
      for (let k = 1; k < N; k++) {
        moment(k);
        const moved = [];
        for (let i = 0; i < now.length; i++) if (now[i] !== first[i]) moved.push(i, now[i]);
        await send(`moment${k}.bin`, new Uint32Array(moved));
      }
      lap('moments');
      await send('scene.json', JSON.stringify({ N, tod, info, list, world: cam.matrixWorld.elements, fov: cam.fov, times, bytes: sent.bytes }));
      lap('all');
      return { native: true, times, bytes: sent.bytes };
    },
  };
}
