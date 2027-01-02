// Puts everything that moves where it is now: traffic, trams, walkers and what they carry.
import * as T from 'three';
import { emptyHands, fullHands, hold, poseOf } from '../carried.js';
import { insideOf, stepAside } from '../elbow-room.js';
import { drape } from '../ground.js';
import { paved } from '../street/shared.js';
import { POSE } from '../poses.js';
import { tramPlace } from '../tram.js';
import { heading, roundX } from '../street/roundabouts.js';
import { send } from './seen.js';

export const moving = {
  placeMoving() {
    {
      const ph = this.sim.phase();
      this.lights.forEach((l, i) => {
        for (const m of l) m.visible = i === ph;
      });
    }
    const m = this.dummy,
      S = this.S,
      path = S.path,
      G = paved(this.G, S.rise),
      set = (im, i, x, y, z, fx, fz, s = 1, up) => {
        m.set(fz * s, 0, fx * s, x, 0, s, 0, y, -fx * s, 0, fz * s, z, 0, 0, 0, 1);
        if (G && !up) drape(G, m.elements, 0);
        for (const q of im) q.setMatrixAt(i, m);
      };
    const fr = (this.fr ||= new T.Frustum()),
      sp = (this.sp ||= new T.Sphere()),
      m3 = (this.m3 ||= new T.Vector3());
    this.dress();
    this.plates.begin();
    this.under.begin();
    this.parked.forEach((q, i) => {
      this.under.add(q.k, q.m);
      if (Math.hypot(q.m[12] - this.cam.position.x, q.m[14] - this.cam.position.z) < 45 * this.fine)
        this.plates.add(q.k, q.m, i + this.sim.veh.length);
    });
    this.cam.updateMatrixWorld();
    fr.setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse),
    );
    const eye = this.cam.position,
      low = eye.y - this.H(eye.x, eye.z) < 3,
      aside = (x, z, fx, fz) => (low ? stepAside(x, z, fx, fz, eye.x, eye.z) : [x, z]);
    for (const v of this.sim.veh)
      v.off = v.hid || insideOf(S, v, [eye.x, eye.y, eye.z], this.H(...path.pos(v.s, v.x))); // never the inside of a bus
    for (const k in this.dyn) {
      const { l, im, lo, out, col } = this.dyn[k],
        c = this.cam.position,
        live = this.fine <= 1 && lo.length,
        n = [0, 0, 0];
      l.forEach((v, j) => {
        const g = roundX(S, v.s, v.x, v.d),
          f = heading(path.at(v.s), g.turn),
          p = path.pos(v.s, g.x);
        v.at = [p[0], p[1], f.tx * v.d, f.tz * v.d];
        if (!this.rendering || v.far === undefined)
          v.far =
            lo.length && Math.hypot(p[0] - c.x, c.y, p[1] - c.z) > (live ? 60 : 75) * this.fine
              ? live
                ? 2
                : 1
              : 0; // no swapping part-way through a picture
        if (
          live &&
          Math.hypot(p[0] - c.x, p[1] - c.z) > 30 &&
          !fr.intersectsSphere(sp.set(m3.set(p[0], 1.5, p[1]), 8))
        )
          return;
        const to = [im, lo, out][v.far],
          i = n[v.far]++;
        set(to, i, p[0], 0, p[1], f.tx * v.d, f.tz * v.d, v.off ? 0 : 1);
        if (!v.off) this.under.add(k, m.elements);
        if (!v.off && Math.hypot(p[0] - c.x, p[1] - c.z) < 45 * this.fine)
          this.plates.add(k, m.elements, v.plate);
        if (lo.length) for (const q of to) if (q.instanceColor) q.instanceColor.array.set(col[j], i * 3);
      });
      [im, lo, out].forEach((a, i) => {
        for (const q of a) {
          q.count = n[i];
          q.visible = n[i] > 0;
          send(q.instanceMatrix, n[i]);
          if (q.instanceColor) send(q.instanceColor, n[i]);
        }
      });
    }
    this.plates.end();
    this.under.end();
    tramPlace(this, set);
    for (const k in this.ext) {
      const { l, im } = this.ext[k],
        [a, b] = { chair: [0, 0], pram: [0.88, 0], dog: [0.35, 0.5] }[k];
      l.forEach((w, i) => {
        const s = w.s + w.d * a,
          [X, Y0] = this.sim.foot({ ...w, s }),
          p = path.pos(s, X + b * w.d),
          f = path.at(w.s),
          Y = this.step(p[0], Y0, p[1]);
        const own = path.pos(w.s, this.sim.foot(w)[0]),
          to = aside(...own, f.tx * w.d, f.tz * w.d); // it goes where its owner goes
        const at = [p[0] + to[0] - own[0], Y, p[1] + to[1] - own[1], f.tx * w.d, f.tz * w.d],
          far = Math.hypot(p[0] - this.cam.position.x, p[1] - this.cam.position.z);
        set(im, i, ...(this.lapse ? this.lapse.stir({ w, r: w.r }, 0, far, ...at) : at));
      });
      for (const q of im) q.instanceMatrix.needsUpdate = true;
    }
    const c = this.cam.position,
      casts = this.casts();
    sp.radius = 2.5;
    emptyHands(this.held);
    for (const q of this.crowd) {
      if (!q.im) continue;
      let n = 0,
        nf = 0,
        late = [];
      for (const a of q.l) {
        let x,
          y,
          z,
          fx,
          fz,
          f0,
          f1,
          mx = 0;
        if (a.st) {
          const s = a.st;
          x = s.x;
          y = s.y;
          z = s.z;
          fx = Math.sin(s.a);
          fz = Math.cos(s.a);
          [f0, f1, mx] = poseOf(s);
        } else if (a.in) {
          const t = a.at(),
            o = a.in;
          if (!t) continue;
          const [X, Z, tx, tz] = t,
            co = Math.cos(o.face),
            si = Math.sin(o.face);
          x = X + tz * a.x + tx * o.z;
          z = Z - tx * a.x + tz * o.z;
          y = o.y;
          fx = tx * co + tz * si;
          fz = tz * co - tx * si;
          f0 = f1 = o.sit === 2 ? POSE.ride[0] : (o.sit ? 16 : 14) + (a.r > 0.5);
        } else if (a.v) {
          const v = a.v;
          if (v.off) continue;
          const f = path.at(v.s),
            p = path.pos(v.s, v.x);
          x = p[0];
          z = p[1];
          y = 0;
          fx = f.tx * v.d;
          fz = f.tz * v.d;
          const u = ((((v.s * v.d * 0.28 + v.r * 9) % 1) + 1) % 1) * 8;
          f0 = 18 + (u | 0);
          f1 = 18 + (((u | 0) + 1) % 8);
          mx = u % 1;
        } else {
          let ph, mv;
          if (a.w) {
            const w = a.w,
              [X, Y] = this.sim.foot(w),
              p = path.pos(w.s, X),
              f = path.at(w.s);
            x = p[0];
            z = p[1];
            y = Y;
            fx = f.tx * w.d;
            fz = f.tz * w.d;
            [x, z] = aside(x, z, fx, fz);
            ph = w.ph;
            mv = w.go;
            if (w.k === 'chair') mv = 2;
          } else {
            const c = this.sim.crosser(a.c),
              p = path.pos(c.s, c.x),
              f = path.at(c.s);
            x = p[0];
            z = p[1];
            y = c.y;
            [x, z] = aside(x, z, -f.tz * c.D, f.tx * c.D);
            const th = (1 - c.turn) * Math.PI,
              ca = Math.cos(th) * c.D,
              sa = Math.sin(th) * c.D;
            fx = -f.tz * ca + f.tx * sa;
            fz = f.tx * ca + f.tz * sa;
            ph = c.ph;
            mv = c.mv;
          }
          if (mv === 2) f0 = f1 = 16;
          else if (mv) {
            const u = (((((ph * 1.45) / q.p.m.step) % 1) + 1) % 1) * 12,
              g = a.hand === 'phone' ? POSE.stroll[0] : a.w?.k === 'pram' ? POSE.push[0] : 0;
            f0 = g + (u | 0);
            f1 = g + (((u | 0) + 1) % 12);
            mx = u % 1;
          } else f0 = f1 = a.hand === 'phone' ? POSE.phone[0] : a.w?.k === 'pram' ? 54 : 14 + (a.r > 0.5);
        }
        if (!a.st) {
          if (a.w || a.c) y = this.step(x, y, z);
          if (G) y += G.H(x, z);
        }
        const look = () => {
          const d = Math.hypot(x - c.x, z - c.z);
          if (d > 170) return -1;
          if (d < (a.in ? 1.6 : 0.8) && Math.abs(y + 0.9 - c.y) < 1.5) return -1; // the camera is inside them, or right at the window they sit behind
          sp.center.set(x, y + 0.9, z);
          return d > 25 && !fr.intersectsSphere(sp) ? -1 : d;
        };
        const d = this.lapse ? this.lapse.once(a, look) : look();
        if (d < 0) continue;
        if (this.lapse) [x, y, z, fx, fz] = this.lapse.stir(a, f0, d, x, y, z, fx, fz);
        if (q.p.m.child && f0 > 17) continue;
        const far = this.fine <= 1 && Math.hypot(d, y - c.y) > (a.in ? 12 : 38) * this.fine,
          go = () => {
            const i = far ? nf++ : n++;
            set([far ? q.far : q.im], i, x, y, z, fx, fz, (0.96 + a.r * 0.07) * (a.in?.size || 1), 1);
            (far ? q.ff : q.f).setXYZ(i, f0, f1, mx);
            if (a.carry && d < 75)
              hold(this.held, set, a.carry, q.p.m.hold, f0, f1, mx, x, y, z, fx, fz, 0.96 + a.r * 0.07);
          };
        far && (a.in || !casts(x, y, z, 1)) ? late.push(go) : go();
      }
      const cast = nf;
      for (const g of late) g();
      q.far.casting = cast;
      for (const [im, f, k] of [
        [q.im, q.f, n],
        [q.far, q.ff, nf],
      ]) {
        im.count = k;
        im.visible = k > 0;
        send(im.instanceMatrix, k);
        send(f, k);
      }
    }
    fullHands(this.held, send);
  },
};
