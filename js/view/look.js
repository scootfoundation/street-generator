// Where the camera stands for each kind of view.
import * as T from 'three';
import { GAZE, clearSpot } from '../clear-spot.js';
import { betweenLanes, openView } from '../elbow-room.js';
import { clearestSpot } from '../first-look.js';
import { AKL } from '../places/auckland.js';

export const looking = {
  /** camera positions: 'road' | 'balcony' | 'eye' | 'bird'; s = metres along the street, or a list to choose the clearest from */
  look(kind, at) {
    const S = this.S,
      list = [].concat(at),
      s = list[0],
      d = s > S.L * 0.62 ? -1 : 1,
      W = (a, x, y) => {
        const p = S.path.pos(a, x);
        return new T.Vector3(p[0], y + this.H(...p), p[1]);
      },
      A = S.layout(s),
      fw = A.find(q => q.t === 'foot') || A[0];
    let p, t;
    const c = S.cross.filter(c => !c.ghost).sort((a, b) => Math.abs(a.s - s) - Math.abs(b.s - s))[0],
      n = c ? c.s : s;
    if (kind === 'balcony') {
      const k = S.geo
        ? { ...AKL.balcony, out: Math.min(5.9, S.bl * 0.8), y: S.bl > 14 ? 15 : 9 }
        : S.where.nzKit
          ? AKL.balcony
          : { back: 27, out: 1.5, y: 17, to: 15, x: 3.4, ty: 0 };
      const spot = (n, way, side, step = 0, up = 0) => ({
        p: W(n - way * (k.back + step), side * (S.bl - k.out), k.y + up),
        t: W(n + way * k.to, -side * k.x, k.ty + up), // no steeper from higher up, or the skyline drops out of sight
        cost: (Math.abs(n - s) / S.L) * 0.2 + (way === d ? 0 : 0.03) + Math.abs(step) * 0.003 + up * 0.006,
      });
      const spots = [];
      for (const at of S.geo && this.out ? [n, ...list.slice(1)] : [])
        for (const way of [d, -d])
          for (const side of [-way, way])
            for (const step of [0, -4, 4, -8, 8])
              for (const up of [0, 5]) spots.push(spot(at, way, side, step, up)); // higher where trees fill the street
      ({ p, t } = spots.length ? clearestSpot(this, spots) : spot(n, d, -d));
    } else if (kind === 'road') {
      const k = AKL.road;
      const from = n - d * k.back;
      p = W(from, betweenLanes(S.layout(from), 0), k.y);
      t = W(n + d * k.to, d * k.tx, k.ty);
    } else if (kind === 'eye' && !S.geo && S.where.nzKit && c && !c.minor && Math.abs(n - s) < 60) {
      const k = AKL.eye;
      p = W(n - d * k.back, d * k.x, k.y);
      t = W(n + d * k.to, d * k.tx, k.ty);
    } else if (kind === 'eye') {
      const across = [0.65, 0.5, 0.35].map(k => d * (fw.x0 * (1 - k) + fw.x1 * k));
      const [s1, x1] = this.out
        ? clearSpot(
            this.out,
            S.path,
            s - d * 6,
            across,
            d,
            this.sim?.cross.map(c => this.sim.crosser(c)),
          )
        : [s - d * 6, across[0]];
      p = W(s1, x1, 1.75);
      t = W(s1 + d * GAZE, 0, 2.6);
    } else {
      p = W(s - d * 62, d * 6, 66);
      t = W(s + d * 6, 0, 0);
    }
    this.cam.position.copy(p);
    this.ctl.target.copy(t);
    this.wide = kind === 'road' ? AKL.road.fov : 0;
    this.lens();
    this.cam.lookAt(t); // who is in front depends on it
    if (this.sim) openView(this);
    this.ctl.home = () => this.look(kind, at);
    this.ctl.update();
    this.moved = true;
  },
};
