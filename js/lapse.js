// Long exposure for people only. The street, trees and vehicles stay sharp while everyone on foot or on a bike is caught at many
// moments and averaged, as if the shutter had been open for them alone. Used by finished pictures (still.js, trace.js).
// Numbers only, no renderer: it moves the people in the simulation back and forth about now, and puts them back at the end.

/**
 * the looks to choose from.
 * secs: how long the shutter is open. moments: how many times people are caught in it. frames: how finely a stride is followed (steps
 * between two of its twelve frames). bikes: share of their true speed, as they would otherwise vanish.
 * sway, turn: how far people shift about while it is open, in metres and radians. away: share of it that somebody standing or sitting is
 * not there, so that the street shows through them. stand: how much of sway and turn somebody standing or sitting gets. near: full blur
 * this many metres from the camera, and less and less both beyond it, so that small figures stay solid, and closer, where the same
 * movement covers far more of the picture and heads would melt away. fast: nobody smears as if quicker than this, in metres a second.
 * wide: nor over more than this share of their distance from the camera: 18 cm at 10 m, less than the width of a head, so that
 * whoever is large in the picture can be made out. soft: fades out towards both ends instead of stopping short.
 */
export const LAPSES = {
  light: { secs: 0.25, moments: 16, frames: 4, bikes: 0.5, sway: 0, turn: 0, away: 0 },
  strong: { secs: 0.9, moments: 64, frames: 1, bikes: 0.35, sway: 0.008, turn: 0.03, away: 0, soft: 1 },
  soft: { secs: 0.3, moments: 48, frames: 2, bikes: 0.4, sway: 0.05, turn: 0.22, stand: 0.25, away: 0, near: 10, fast: 1.5, wide: 0.018, soft: 1 },
};

const fract = v => v - Math.floor(v);
const GOLD = 0.61803398875;
/** a bell curve from a number between 0 and 1, roughly -2.5 to 2.5 */
const bell = u => {
  const p = Math.min(0.995, Math.max(0.005, u));
  return (p ** 0.135 - (1 - p) ** 0.135) / 0.1975;
};
/** out of sight, far under the street. The path tracer cannot take a shape of no size */
export const AWAY = 500;

export class Lapse {
  /** look: a name from LAPSES, or an object like those. most: no more moments than this, such as the samples there are */
  constructor(view, look, most = 1e9) {
    this.o = typeof look === 'string' ? LAPSES[look] : look;
    if (!this.o) throw Error('no long exposure is called ' + look);
    const { sim } = view;
    this.sim = sim;
    this.n = Math.max(1, Math.min(this.o.moments, most));
    const { cam, S } = view,
      { near, secs, fast = 1e9, wide = 1e9 } = this.o,
      // share of the full blur for somebody at s, x who moves at v metres a second
      size = (s, x, v) => {
        if (!near) return 1;
        const [X, Z] = S.path.pos(s, x);
        const d = Math.hypot(X - cam.position.x, cam.position.y - view.H(X, Z) - 1, Z - cam.position.z);
        return Math.min(this.size(d) * Math.min(1, fast / v), (wide * d) / (v * secs));
      };
    this.walk = sim.walk.map(w => [w, w.s, w.ph, size(w.s, sim.foot(w)[0], w.v || fast)]);
    // how fast each person crossing really goes depends on how wide the street is
    this.cross = sim.cross.map(c => {
      const a = sim.crosser(c),
        b = sim.crosser(c, sim.t + 0.05);
      return [c, size(a.s, a.x, Math.abs(b.x - a.x) / 0.05 || fast)];
    });
    this.bikes = sim.veh.filter(v => v.k === 'rider' && !v.hid).map(v => [v, v.s, size(v.s, v.x, v.v * this.o.bikes || fast)]);
    this.memo = new Map();
    this.k = -1; // now, before anybody has moved
  }
  /** put everybody where they are at moment k. Any run of moments in a row is spread evenly over the time */
  at(k) {
    const { o, sim } = this;
    this.k = k;
    let u = fract((k + 0.5) * GOLD);
    if (o.soft) u = u < 0.5 ? Math.sqrt(u / 2) : 1 - Math.sqrt((1 - u) / 2);
    const t = (u - 0.5) * o.secs;
    for (const [w, s, ph, f] of this.walk) {
      const d = w.go === false ? 0 : w.v * (w.pace ?? 1) * t * f;
      w.s = s + d * w.d;
      w.ph = ph + d / 1.45;
    }
    for (const [v, s, f] of this.bikes) v.s = s + v.v * v.d * t * o.bikes * f;
    for (const [c, f] of this.cross) c.ahead = sim.within(t * f);
  }
  /** share of the full blur for somebody d metres from the camera */
  size(d) {
    const { near } = this.o;
    if (!near) return 1;
    return d > near ? near / d : (d / near) ** 1.5;
  }
  /** what f() says about somebody the first time, for the whole picture: who is drawn must not change while the shutter is open */
  once(a, f) {
    if (!this.memo.has(a)) this.memo.set(a, f());
    return this.memo.get(a);
  }
  /**
   * the small movements of somebody d metres away: a is one of the crowd, or { w, r } for what a walker
   * has with them, such as a dog or a pram, which then moves as they do. f: the pose they are in. Returns [x, y, z, fx, fz] */
  stir(a, f, d, x, y, z, fx, fz) {
    const { o, k } = this;
    if (k < 0 || a.in || a.v) return [x, y, z, fx, fz]; // somebody on a bike moves with it and no further, or the two come apart
    const r = j => fract(a.r * (91.7 + j * 37.3) + x0(a) + (k + 1) * [0.7548777, 0.5698403, 0.8191725, 0.4142136][j]),
      still = a.w ? a.w.go === false || a.w.k === 'chair' : f > 11 && f < 30,
      size = (a.st?.seat ? 0.5 : 1) * (still ? (o.stand ?? 1) : 1) * this.once(a.w || a.st || a.c, () => this.size(d)),
      th = bell(r(2)) * o.turn * 0.5 * size * (still ? 1 : 0.3),
      c = Math.cos(th),
      s = Math.sin(th);
    return [
      x + bell(r(0)) * o.sway * size,
      still && r(3) < o.away * size ? y - AWAY : y,
      z + bell(r(1)) * o.sway * size,
      fx * c + fz * s,
      fz * c - fx * s,
    ];
  }
  end() {
    for (const [w, s, ph] of this.walk) {
      w.s = s;
      w.ph = ph;
    }
    for (const [v, s] of this.bikes) v.s = s;
    for (const [c] of this.cross) c.ahead = 0;
  }
}
/** two people with the same number still move differently */
const x0 = a => (a.st ? a.st.x * 3.17 + a.st.z * 1.71 : 0);

/** open the shutter for a picture with this many samples. Call before placeMoving(); undo with shut() */
export function open(view, look, samples) {
  if (look) view.lapse = new Lapse(view, look, samples);
}
export function shut(view) {
  view.lapse?.end();
  view.lapse = null;
}

/** the choice in the Render box, the usual one first. Blur on vehicles as well needs the path tracer */
const CHOICES = [
  ['soft', 'People only, everyone soft'],
  ['', 'None'],
  ['all', 'People and vehicles, true speed'],
  ['light', 'People only, light blur'],
  ['strong', 'People only, long exposure'],
];
export const blurChoice = able =>
  '<label>Motion blur<select id="rm">' +
  CHOICES.filter(c => able || c[0] !== 'all').map(c => `<option value="${c[0]}">${c[1]}</option>`).join('') +
  '</select></label>';
/** what a choice means for a picture */
export const blurOf = v => ({ shutter: v === 'all' ? 1 / 80 : 0, people: LAPSES[v] ? v : undefined });
