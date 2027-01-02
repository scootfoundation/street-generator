// Turns what generate() made into things on screen. The land, the surfaces, the objects, the traffic and the people each have a method.
import * as T from 'three';
import { Flock } from '../around/flock.js';
import { sink } from '../around/harbour.js';
import { groundPictures, level, plainLand, spread } from '../around/ground-paint.js';
import { otherSide } from '../carmodels.js';
import { heldBy } from '../carried.js';
import { flowers } from '../drift.js';
import { atWheel, keepInside, riders } from '../figures.js';
import { parkedCars } from '../fleet.js';
import { generate } from '../generate.js';
import { settle } from '../grit.js';
import { lampMap } from '../litlive.js';
import { objectOf } from '../objects.js';
import { boxful } from '../places/auckland-flax.js';
import { drawRoadsigns } from '../places/auckland-signart.js';
import { AKL } from '../places/auckland.js';
import { Plates } from '../plates.js';
import { askForAll, noSurroundings } from '../shaders.js';
import { sheet } from '../signs.js';
import { Sim } from '../sim.js';
import { wrap } from '../textures.js';
import { copied, sparser, thin } from '../thin.js';
import { tramBuild } from '../tram.js';
import { Undercar } from '../undercar.js';

export const building = {
  /** rebuild everything from a resolved street */
  build(S) {
    const key = JSON.stringify([{ ...S.st, sun: 0, cams: 0 }, S.L, !!S.geo]); // cams: cameras, see native/app
    if (this.S && key === this.built && S.st.sun !== this.builtSun) {
      this.builtSun = S.st.sun;
      this.S.st = S.st;
      if (this.sunAt !== S.st.sun) this.setSun(S.st.sun);
      return;
    } // only the sun moved: the street stands
    this.built = key;
    this.builtSun = S.st.sun;
    for (const k in this.M) this.M[k].name_ = k;
    for (const c of [...this.world.children]) {
      this.world.remove(c);
      if (c.isInstancedMesh) c.dispose();
      else c.geometry?.dispose();
    }
    // Copies made for this street alone go too, each with its stand-in, which uses the same numbers. Shapes that every street
    // shares stay: letting one go while another shape uses its numbers would leave that one blank.
    for (const [, g, light] of this.dual || []) if (this.own.has(g)) light.dispose();
    for (const g of this.own) g.dispose();
    this.own.clear();
    this.S = null;
    const o = generate(S),
      sim = new Sim(S);
    sim.steer(o);
    this.out = o;
    this.sim = sim;
    this.S = S;
    this.props = S.st.drive === 'left' ? (this.propsL ||= otherSide(this.propsR)) : this.propsR;
    this.lod = [];
    this.dual = [];
    this.full = undefined;
    const G = (this.G = S.ground);
    {
      const t = new T.DataTexture(
        G ? Uint16Array.from(G.data, T.DataUtils.toHalfFloat) : new Uint16Array(1),
        G ? G.nx : 1,
        G ? G.nz : 1,
        T.RedFormat,
        T.HalfFloatType,
      );
      t.minFilter = t.magFilter = T.LinearFilter;
      t.needsUpdate = true;
      this.gi.giH.value?.dispose();
      this.gi.giH.value = t;
      if (G)
        this.gi.giHr.value.set(
          G.x0 - G.cell / 2,
          G.z0 - G.cell / 2,
          1 / (G.nx * G.cell),
          1 / (G.nz * G.cell),
        );
    }
    this.scene.fog.density = o.rec && !o.rec.base ? 0.00024 : G?.real ? 0.0004 : 0.0008; // where there is a neighbourhood to see, the air is clear enough to see it
    this.land(o);
    this.surfaces(o);
    o.mesh = null; // these are shapes now, and the lists they came from are larger still
    this.marks();
    this.objects(o);
    this.traffic(o);
    this.people(o);
    this.bounceStart();
    this.setSun(S.st.sun);
    this.sunRest();
    this.placeMoving();
    this.cull(true);
    performance.mark('street: shapes made');
    this.moved = true;
    if (this.unseen) return;
    if (!this.scene.environment) this.scene.environment = (this.envRT = noSurroundings(this)).texture;
    askForAll(this);
    performance.mark('street: programs asked for');
    this.capture();
    performance.mark('street: surroundings drawn');
  },
  /** the land itself, with its picture of lawns and streets where the surroundings are known */
  land(o) {
    const S = this.S,
      G = this.G,
      q = sink(G ? G.sheet() : level(), S);
    const parts = o.rec ? spread(q) : [plainLand(q)];
    for (const t of this.pictures || []) t.dispose();
    this.pictures = o.rec ? groundPictures(o.rec) : [];
    parts.forEach((g, i) => {
      if (!g.attributes.normal) g.computeVertexNormals();
      const M = ((this.gndM ||= [])[i] ||= this.lit(
        new T.MeshStandardMaterial({ roughness: 1, vertexColors: true }),
      ));
      M.name_ = 'gnd' + i;
      const t = this.pictures[i] || null;
      if (!!M.map !== !!t) M.needsUpdate = true;
      M.map = t;
      M.color.set(t ? '#e4e4e4' : (S.geo ? S.leafy : S.where.nzKit) ? AKL.ground : '#8b8c8a');
      const m = new T.Mesh(g, M);
      m.receiveShadow = true;
      this.world.add(m);
    });
    this.flock = o.around ? new Flock(this, o.around) : null;
  },
  /** flat and built surfaces: one shape for each material */
  surfaces(o) {
    for (const k of ['akl', 'ny', 'retail', 'ind']) {
      const m = this.M['signs_' + k];
      if (o.mesh['signs_' + k] && !m.map) {
        m.map = sheet(k, wrap);
        m.needsUpdate = true;
      }
    }
    if (o.mesh.roadsign) drawRoadsigns(this.M, o.roadNames);
    for (const k in o.mesh) {
      const q = o.mesh[k],
        g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(q.p, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(q.n, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(q.uv, 2));
      g.setAttribute('color', new T.Float32BufferAttribute(q.c, 3));
      g.setIndex(
        q.p.length / 3 > 65535 ? new T.Uint32BufferAttribute(q.i, 1) : new T.Uint16BufferAttribute(q.i, 1),
      );
      const m = new T.Mesh(g, this.M[k]);
      m.receiveShadow = true;
      m.castShadow =
        !/white|yellow|repair|footseal|aklpaint|tar$|edge|slab|service|decal|tactile|bills|asphalt|bike|bus|wear|track|rail|groove|grass|lawn|water|sea$/.test(
          k,
        );
      this.world.add(m);
    }
  },
  /** everything that is placed: which shape, and from how far off, is in objects.js */
  objects(o) {
    const S = this.S;
    // split objects with variants
    const I = o.inst,
      add = (k, m, c) => {
        const q = (I[k] ||= { m: [], c: [], cell: [] });
        q.m.push(...m);
        q.c.push(...c);
        q.cell.push(0);
      };
    if (I.canopy) {
      I.canopy.cell.forEach((c, i) => add('canopy' + c, I.canopy.m.slice(i * 16, i * 16 + 16), [1, 1, 1]));
      delete I.canopy;
    }
    if (I.planter) {
      const fill = S.where.nz ? boxful : flowers;
      for (let i = 0; i < I.planter.cell.length; i++)
        for (const [e, d] of [-0.5, -0.27, 0, 0.26, 0.5].entries()) {
          const m = I.planter.m.slice(i * 16, i * 16 + 16),
            [kind, size] = fill(i)[e],
            t = (0.6 + ((i * 7 + e * 3) % 5) * 0.06) * size;
          m[12] += m[0] * d;
          m[14] += m[2] * d;
          m[13] += 0.52; // leaves that droop lie over the rim, not through it
          for (const j of [0, 2, 8, 10]) m[j] *= t;
          m[5] = t * 1.05;
          add('plant_' + kind, m, [1, 1, 1]);
        }
    }
    settle(I, this.props, add, S.ver === 'after');
    for (const k in I) {
      const q = I[k],
        n = q.cell.length,
        tr = this.as.trees[k];
      const { far, near = 75, r = 4, speck, shadow, cells } = objectOf(k);
      if (tr) {
        const bush = /bush/.test(k);
        this.lod.push({
          k,
          q,
          n,
          r,
          near,
          off: bush ? 1e9 : 120,
          out: bush
            ? []
            : tr.lo.map(([g, m]) =>
                this.mkInst(/^leaf/.test(m) ? sparser(g, 0.5, 1.42) : g, this.M[m], n, null, q.c),
              ),
          far,
          hi: tr.hi.map(([g, m]) => this.mkInst(g, this.M[m], n, null, q.c)),
          lo: tr.lo.slice(bush ? 1 : 0).map(([g, m]) => this.mkInst(g, this.M[m], n, null, q.c)),
        });
        continue;
      }
      if (k === 'cafe') {
        const mk = l => this.as.cafe.map(c => this.mkInst(c[l], this.M['cafe' + c.k], n));
        this.lod.push({ k, q, n, r, near, far, hi: mk('g'), lo: mk('lo') });
        continue;
      }
      const P = this.props[k];
      if (!P) {
        console.warn('no geometry for', k);
        continue;
      }
      if (!far) {
        for (const p of P) {
          const im = this.mkInst(p.g, this.M[p.m], n, q.m, q.c, cells && p.m !== 'tint' ? q.cell : null);
          if (shadow === false) im.castShadow = false;
        }
        continue;
      }
      const mk = (P = []) =>
        P.map(p => {
          const im = this.mkInst(p.g, this.M[p.m], n, null, q.c);
          if (shadow === false) im.castShadow = false;
          return im;
        });
      const light = this.props[k + '_lo'];
      this.lod.push({
        k,
        q,
        n,
        r,
        near,
        off: 60,
        far,
        hi: mk(P),
        lo: mk(light),
        out: speck ? this.mkFar(light || P, n, q.c, speck) : mk(this.props['far' + k]),
      });
    }
    lampMap(this.gi, o.inst.box, (x, z) => this.H(x, z));
    // the lit lenses of the traffic lights, one set for each phase
    this.lights = [[], [], [], []];
    for (const k in o.inst) {
      const P = this.props[k],
        q = o.inst[k];
      P?.lit?.forEach((l, i) => {
        for (const p of l) {
          const m = this.mkInst(p.g, this.M[p.m], q.m.length / 16, q.m);
          m.castShadow = false;
          this.lights[i].push(m);
        }
      });
    }
  },
  /** vehicles, and what walkers bring with them */
  traffic(o) {
    const S = this.S;
    // moving things
    const V = (this.dyn = {});
    for (const k of new Set(this.sim.veh.map(v => v.k).filter(k => k !== 'tram'))) {
      const l = this.sim.veh.filter(v => v.k === k);
      const name = k === 'rider' ? 'bike' : k === 'bus' && S.st.drive === 'left' ? 'busL' : k,
        col = l.map(v =>
          /taxi|cab/.test(k) ? [0.98, 0.48, 0.006] : /^bus/.test(k) ? [1, 1, 1] : v.paint || this.carCol(v.r),
        ),
        mk = n => (this.props[n] || []).map(p => this.mkInst(p.g, this.M[p.m], l.length, null, col.flat()));
      if (l.length)
        V[k] = {
          l,
          col,
          im: mk(name),
          lo: mk(name + '_lo'),
          out: this.mkFar(this.props[name + '_lo'] || [], l.length, col.flat(), 0.12),
        };
    }
    this.parked = parkedCars(o, S.path);
    this.sim.veh.forEach((v, i) => (v.plate = i));
    this.plates = new Plates(this, this.sim.veh.length + this.parked.length);
    this.under = new Undercar(this, this.sim.veh.length + this.parked.length);
    this.exposure = 1.4 * (S.where.nzKit ? AKL.exposure : 1);
    tramBuild(this);
    this.ext = {};
    for (const k of ['chair', 'pram', 'dog']) {
      const l = this.sim.walk.filter(w => w.k === k);
      if (l.length)
        this.ext[k] = {
          l,
          im: this.props[k].map(p =>
            this.mkInst(
              p.g,
              this.M[p.m],
              l.length,
              null,
              k === 'dog'
                ? l.flatMap(
                    w =>
                      [
                        [0.3, 0.15, 0.06],
                        [0.02, 0.018, 0.016],
                        [0.55, 0.42, 0.25],
                        [0.6, 0.57, 0.5],
                        [0.12, 0.06, 0.03],
                        [0.2, 0.19, 0.18],
                      ][(w.r * 1e3) % 6 | 0],
                  )
                : null,
            ),
          ),
        };
    }
  },
  /** who everybody is, and their shapes */
  people(o) {
    const S = this.S;
    const all = [
        ...o.people.map(p => ({ st: p, r: p.r })),
        ...this.sim.walk.map(w => ({ w, r: w.r })),
        ...this.sim.cross.map(c => ({ c, r: c.r })),
        ...this.sim.veh.filter(v => v.k === 'rider').map(v => ({ v, r: v.r })),
        ...riders(this),
      ],
      folk = this.as.people.filter(p => !p.m.job),
      ad = folk.filter(p => !p.m.child),
      drivers = this.as.people.filter(p => p.m.job === 'driver');
    this.crowd = this.as.people.map(p => ({ p, l: [] }));
    {
      const near = new Map(),
        path = S.path;
      let qi = 0; // nobody stands near someone who looks the same: everyone takes the look worn furthest from them
      for (const q of all) {
        const kid = folk.filter(p => p.m.child),
          set =
            atWheel(q) && drivers.length
              ? drivers
              : q.st?.child
                ? kid
                : q.in || q.v || q.st || q.w?.k || q.w?.by
                  ? ad
                  : folk,
          p0 = q.st
            ? [q.st.x, q.st.z]
            : q.w
              ? path.pos(q.w.s, this.sim.foot(q.w)[0])
              : q.c
                ? (c => path.pos(c.s, c.x))(this.sim.crosser(q.c))
                : null,
          at = (((qi++ * 0.618034 + 0.13) % 1) * set.length) | 0;
        let p = set[at];
        if (p0) {
          let best = -1;
          for (let k = 0; k < set.length; k++) {
            const t = set[(at + k) % set.length];
            let d = 60;
            for (const e of near.get(t) || []) d = Math.min(d, Math.hypot(e[0] - p0[0], e[1] - p0[1]));
            for (const e of near.get(t.twin) || [])
              d = Math.min(d, 2 * Math.hypot(e[0] - p0[0], e[1] - p0[1])); // the same face in other clothes
            if (d > best) {
              best = d;
              p = t;
            }
            if (best >= 60) break;
          }
          (near.get(p) || near.set(p, []).get(p)).push(p0);
        }
        q.looks = p.m.n;
        this.crowd.find(c => c.p === p).l.push(q);
      }
    }
    for (const c of this.crowd) for (const q of c.l) if (q.in) q.x = keepInside(q, c.p.m.reach);
    this.held = heldBy(this, all);
    for (const c of this.crowd) {
      const n = c.l.length;
      if (!n) continue;
      c.p.g.userData.shade = 0.055;
      const mk = g => {
        const f = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3);
        const first = g;
        g = g.clone();
        g.setAttribute('aF', f);
        this.own.add(g);
        if (g.userData.shade && !this.unseen) copied(g, first, g.userData.shade);
        const im = this.mkInst(g, c.p.mat, n);
        im.customDepthMaterial = c.p.depth;
        return [im, f];
      };
      [c.im, c.f] = mk(c.p.g);
      [c.far, c.ff] = mk(this.unseen ? c.p.g : thin(c.p.g, 0.05));
    }
  },
};
