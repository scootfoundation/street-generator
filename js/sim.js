// Moving things: traffic, bikes and people on foot. Pure numbers, no renderer.
import { rng, armOf } from './model.js';
import { mixed } from './fleet.js';
import { TRUCKS } from './truck-sizes.js';
import { spread } from './crossing.js';
import { waiting } from './places/auckland-road.js';
import { isMotorway } from './places/auckland-motorway-types.js';
import { roundX } from './street/roundabouts.js';
import { slips } from './street/slip-lanes.js';
import { waitingToTurn } from './places/auckland-arterial.js';
import { crowd, spacing, traffic } from './street-life.js';
import { pairUp, ways, giveWay } from './people.js';
import { bikeLine } from './bike-line.js';
import { TRAM, tramFree, seedTrams } from './lightrail.js';
const CYC = 38,
  GREEN = 19,
  AMB = 3;
/** what drives on a motorway, each up to its share of 1. The shares are a guess */
const FAST = [
  ['bus', 0.02],
  ['hybrid', 0.27],
  ['sedan', 0.45],
  ['suv', 0.68],
  ['pickup', 0.8],
  ['van', 0.9],
  ['truckbox', 0.94],
  ['truckcurtain', 0.97],
  ['trucksemi', 1],
];
export class Sim {
  constructor(R, nPeople) {
    this.R = R;
    this.t = 0;
    const r = (this.r = rng(R.st.seed * 53 + 11)),
      busy = R.st.busy,
      lo = (this.lo = -Math.max(0, R.ext[0] - 15)),
      hi = (this.hi = R.L + Math.max(0, R.ext[1] - 15));
    this.veh = [];
    this.walk = [];
    this.cross = [];
    const A = R.layout(R.L / 2),
      kinds = [
        ['taxi', 0.25],
        ['cab', 0.36],
        ['hybrid', 0.6],
        ['sedan', 0.7],
        ['suv', 0.8],
        ['pickup', 0.86],
        ['van', 0.94],
        ['truck', 1],
      ],
      akl = R.where.nzKit,
      homes = R.area.kind === 'suburb', // people drive there, and few walk
      quiet = R.area.quiet,
      fast = isMotorway(R),
      busway = A.some((q, i) => /^bus/.test(q.t) && (fast || /^bus/.test(A[i + 1]?.t))); // buses keep to their own lanes
    if (akl) kinds.splice(0, 2, ['bus', 0.13]);
    // no bus route runs down a back street: on a real street the carriageway has to be wide enough for two to pass
    const carriageway = A.filter(q => /lane|bus|park|track|turn/.test(q.t)).reduce((w, q) => w + q.w, 0);
    if (akl && R.geo && (carriageway < 6 || quiet)) kinds[0][0] = 'van';
    if (fast) kinds.splice(0, kinds.length, ...FAST);
    const mix = traffic(R, kinds),
      thin = spacing(R);
    const seen = new Set();
    // on a motorway lanes come, go and shift along the way, so each is known by its place from the left
    const nth = (L, q) => L.filter(v => v.t === q.t && v.d === q.d && v.x1 - v.x0 > 2).indexOf(q);
    for (const s of [5, R.L * 0.3, R.L / 2, R.L * 0.7, R.L - 5])
      for (const [q, L] of R.layout(s).map((q, i, L) => [q, L])) {
        const x = (q.x0 + q.x1) / 2,
          no = fast ? nth(L, q) : 0,
          k =
            q.t === 'track' ? 'track' + q.d : fast ? [q.t, q.d, no].join() : q.t + Math.round(x / 2.2) + q.d;
        if (!/lane|^bus|bike|track/.test(q.t) || q.w < 1.2 || no < 0 || seen.has(k)) continue;
        seen.add(k);
        const shared = q.t === 'slane';
        const gap = shared
          ? 70 - busy * 40
          : q.t === 'lane'
            ? fast
              ? 27
              : quiet
                ? 190
                : homes
                  ? 48
                  : (26 - busy * 13) * thin
            : /^bus/.test(q.t) || q.t === 'track'
              ? 150
              : 17 - busy * 9;
        for (
          let p = lo + r() * gap;
          p < hi;
          p +=
            gap * (q.t === 'bike' ? 0.25 + r() * r() * 2.4 : 0.55 + r() * 0.9) + (/^bus/.test(q.t) ? 15 : 3)
        ) {
          const z = r();
          const here =
            fast &&
            R.layout(Math.min(R.L, Math.max(0, p))).filter(
              v => v.t === q.t && v.d === q.d && v.x1 - v.x0 > 2,
            )[no];
          if (fast && !here) continue;
          const K = mix.find(a => z < a[1] && !((shared || busway) && a[0] === 'bus'))[0];
          this.veh.push({
            k: q.t === 'track' ? 'tram' : /^bus/.test(q.t) ? 'bus' : q.t === 'bike' ? 'rider' : K,
            t: q.t,
            d: q.d,
            s: p,
            s0: p,
            x: here ? (here.x0 + here.x1) / 2 : x,
            v: q.t === 'bike' ? 4 + r() * 1.5 : (7.5 + r() * 1.5) * (shared ? 0.4 : 1),
            vm: q.t === 'bike' ? 4 + r() * 2 : (7.5 + r() * 2) * (shared ? 0.4 : 1),
            len:
              q.t === 'track'
                ? TRAM.len
                : /^bus/.test(q.t) || (q.t === 'lane' && K === 'bus')
                  ? 12.6
                  : q.t === 'bike'
                    ? 2
                    : K === 'truck'
                      ? 7.2
                      : (TRUCKS[K]?.[0] ?? 5),
            r: r(),
            j: (r() - 0.5) * (q.t === 'bike' ? 0.7 : q.t === 'track' ? 0 : 0.2),
          });
        }
      }
    // streets where trams and cars share the lane
    if (R.geo && R.ver === 'before' && A.some(q => q.t === 'track') && !A.some(q => /lane|bus/.test(q.t)))
      for (const q of A)
        if (q.t === 'track')
          for (let p = lo + r() * 20; p < hi; p += 24 + r() * 34) {
            const z = r();
            this.veh.push({
              k: z < 0.6 ? 'hybrid' : z < 0.8 ? 'sedan' : z < 0.95 ? 'suv' : 'van',
              t: 'track',
              d: q.d,
              s: p,
              s0: p,
              x: (q.x0 + q.x1) / 2,
              v: 8,
              vm: 7.5 + r() * 2,
              len: 5,
              r: r(),
              j: 0,
            });
          }
    mixed(R, this.veh);
    if (fast) for (const q of this.veh) [q.v, q.vm] = [q.v * 2.7, q.vm * 2.7]; // about 80 km/h
    const n = fast
      ? 0
      : Math.round((hi - lo) * (quiet ? 0.02 : homes ? 0.05 : (0.2 + busy * 0.62) * crowd(R)));
    for (let i = 0; i < n; i++)
      this.walk.push({
        side: r() < 0.5 ? -1 : 1,
        f: 0.12 + r() * 0.76,
        s: lo + r() * (hi - lo),
        d: r() < 0.5 ? 1 : -1,
        v: 1.15 + r() * 0.5,
        r: r(),
        ph: r(),
      });
    this.walk.forEach((w, i) => {
      w.k = ['chair', 0, 'dog', 0, 0, 'pram', 0, 0, 0, 0, 'dog', 0, 0, 0, 'pram', 0, 0, 0, 0][i % 19] || null;
    });
    pairUp(this.walk);
    for (const c of R.cross)
      if (!c.ghost && !c.minor)
        for (const e of [-1, 1])
          for (let i = 0; i < (4 + busy * 8) * crowd(R); i++)
            this.cross.push({
              c,
              e,
              o: ((i * 0.618 + r() * 0.2) % 1) * 2.6,
              dl: r() * 9,
              v: 1.35 + r() * 0.5,
              d: r() < 0.5 ? 1 : -1,
              r: r(),
              ph: r(),
            });
    this.cross = spread(this.cross, (q, t) => this.crosser(q, t), CYC, GREEN + AMB);
    for (let i = 0; i < 260; i++) this.step(0.12);
    this.t = Math.floor(this.t / CYC) * CYC + GREEN + AMB + 6.5;
    this.settle();
    // the opening picture: bikes spread along their lane
    for (const q of this.veh) {
      if (q.t === 'bike') {
        const s = lo + (((q.s0 - lo) * 1.13 + q.r * 9) % (hi - lo)),
          l = this.lane(q, s);
        if (l) {
          q.s = s;
          q.x = q.px = bikeLine(this.R.layout(s), l, q.j);
          q.v = q.vm;
          q.hid = false;
        }
      }
    }
    // nothing may start on top of something else
    for (const q of this.veh)
      if (
        this.veh.some(
          o =>
            o !== q &&
            !o.gone &&
            o.t === q.t &&
            Math.abs(o.x - q.x) < (q.t === 'bike' ? 0.6 : 1.6) &&
            Math.abs(o.s - q.s) < (q.t === 'bike' ? 1.4 : (o.len + q.len) / 2 + 0.2),
        )
      )
        q.gone = true;
    // nor be in a junction or on its crossings: the lights are red for this street and people are crossing it
    for (const q of this.veh)
      for (const c of this.R.cross)
        if (!c.minor) {
          const e = Math.abs(q.s - c.s);
          if (e < c.hw + 5.6 + q.len / 2) q.gone = true;
        }
    this.veh = this.veh.filter(q => !q.gone);
    if (R.geo) this.spread();
    seedTrams(this);
    this.veh.push(...waiting(R));
    this.veh.push(...waitingToTurn(R));
  }
  /** the opening picture of a real street: a red light upstream can leave the whole view empty, above all on one-way streets, so vehicles from the longest queues are moved into the gaps */
  spread() {
    const { R, lo, hi } = this,
      rows = {};
    for (const q of this.veh)
      if (/^(lane|bus)$/.test(q.t) && !q.hid) (rows[q.t + q.d + Math.round(q.x / 2.6)] ||= []).push(q);
    for (const k in rows) {
      const a = rows[k],
        min = a[0].t === 'bus' ? 90 : 34;
      for (let n = 0; n < 16 && a.length > 2; n++) {
        a.sort((p, q) => p.s - q.s);
        let give = -1,
          tight = 11,
          at = -1,
          gap = min;
        for (let i = 0; i < a.length; i++) {
          const p = i ? a[i - 1].s : lo,
            e = a[i],
            g = e.s - p;
          if (g > gap) {
            gap = g;
            at = i;
          }
          if (i && i < a.length - 1) {
            const t = (a[i + 1].s - p) / 2;
            if (t < tight) {
              tight = t;
              give = i;
            }
          }
        }
        if (at < 0 || give < 0) break;
        const from = at ? a[at - 1].s : lo,
          q = a[give],
          spot = [0.5, 0.42, 0.58, 0.35, 0.65, 0.28, 0.72, 0.2, 0.8]
            .map(f => from + gap * (gap > 2.4 * min ? f * 0.5 : f) + (q.r - 0.5) * 5)
            .find(
              s =>
                R.cross.every(c => Math.abs(s - c.s) > c.hw + (c.minor ? 0 : 7) + q.len / 2) &&
                this.veh.every(
                  o =>
                    o === q ||
                    o.t === 'bike' ||
                    Math.abs(o.s - s) > (o.len + q.len) / 2 + 5 ||
                    Math.abs(o.x - q.x) > 2,
                ) &&
                this.lane(q, s),
            );
        if (spot === undefined) break;
        const l = this.lane(q, spot);
        q.s = spot;
        q.x = q.px = q.tx = (l.x0 + l.x1) / 2 + q.j;
        q.v = q.vm;
        q.wait = 0;
      }
    }
  }
  /** let people on foot walk round what stands on the footways of scene o, and round each other */
  steer(o) {
    mixed(this.R, this.veh, o.cars); // again, now that the parked cars and those waiting to turn are known
    this.ways = ways(o, this.R, this.lo - 1, this.hi + 1);
    for (let i = 0; i < 40; i++) giveWay(this.walk, q => this.foot(q)[0], 0.1, this.ways);
  }
  settle() {
    for (let i = 0; i < 50; i++) {
      const t = this.t;
      this.step(0.1);
      this.t = t;
    }
  }
  /** what the traffic lights show: see PHASES in signals.js */
  phase() {
    const p = this.t % CYC;
    return p < GREEN ? 0 : p < GREEN + AMB ? 1 : p < CYC - AMB ? 2 : 3;
  }
  main() {
    const p = this.t % CYC;
    return p < GREEN;
  }
  lane(q, s) {
    let b = null,
      bd = 9;
    for (const l of this.R.layout(s))
      if (l.t === q.t && l.w > 1 && l.d === q.d) {
        const d = Math.abs((l.x0 + l.x1) / 2 - q.x);
        if (d < bd) {
          bd = d;
          b = l;
        }
      }
    return b;
  }
  step(dt) {
    this.t += dt;
    const g = this.main(),
      { R, lo, hi } = this,
      span = hi - lo,
      by = {};
    for (const q of this.veh) if (!q.still) (by[q.t + q.d] ||= []).push(q);
    for (const q of this.veh)
      if (!q.still) {
        const l = this.lane(q, q.s + q.d * 9) || this.lane(q, q.s);
        q.tx = l ? (l.x0 + l.x1) / 2 : q.x;
      }
    for (const k in by) {
      const a = by[k].sort((p, q) => (p.s - q.s) * p.d); // leader is later in the list
      for (let i = 0; i < a.length; i++) {
        const q = a[i];
        let free = 60;
        for (let j = i + 1; j < a.length && j < i + 9; j++)
          if (
            !a[j].wait &&
            (Math.abs(a[j].x - q.x) < (q.t === 'bike' ? 0.7 : 1.5) ||
              (q.t !== 'bike' && Math.abs(a[j].tx - q.tx) < 1))
          ) {
            free = (a[j].s - q.s) * q.d - (a[j].len + q.len) / 2 - (q.t === 'bike' ? 0.6 : 1.6);
            break;
          }
        if (!g)
          for (const c of R.cross)
            if (!c.minor) {
              const st = (c.s - q.s) * q.d - c.hw - 6.6 - q.len / 2;
              if (st > -1.5 && st < free) free = st;
            }
        if (q.k === 'tram') free = tramFree(q, free, R, dt);
        const want = Math.min(q.vm, Math.max(0, free) * 0.7);
        q.v += Math.max(-7 * dt, Math.min(2.4 * dt, want - q.v));
        if (free < 0.1) q.v = 0;
        q.s += q.v * q.d * dt;
        if (q.s > hi || q.s < lo) {
          const to = q.s > hi ? lo : hi,
            sv = q.x;
          const e = this.lane({ ...q, x: q.x }, to),
            ex = e ? (e.x0 + e.x1) / 2 : q.x;
          if (
            a.some(
              o =>
                o !== q &&
                Math.abs(o.s - to) < (o.len + q.len) / 2 + 4 &&
                Math.abs(o.x - ex) < (q.t === 'bike' ? 0.8 : 2.4),
            )
          ) {
            q.s = q.d > 0 ? hi + 0.01 : lo - 0.01;
            q.v = 0;
            q.wait = 1;
          } else {
            q.s = to;
            q.x = ex;
            q.wait = 0;
          }
        }
        const l = this.lane(q, q.s);
        q.hid = q.wait || (!l && !R.inCross(q.s));
        if (l && q.t === 'bike') {
          // steering by the lane a little ahead, so that nobody cuts a corner where the lane shifts
          const to = q.s + q.d * 1.5,
            n = this.lane(q, to),
            at = n ? bikeLine(R.layout(to), n, q.j) : bikeLine(R.layout(q.s), l, q.j);
          q.px = q.x;
          q.x += (at - q.x) * Math.min(1, dt * q.v * 0.6);
        } else if (l) {
          const tx = (l.x0 + l.x1) / 2 + Math.max(-l.w / 2 + 0.4, Math.min(l.w / 2 - 0.4, q.j));
          q.px = q.x;
          q.x += (tx - q.x) * Math.min(1, dt * q.v * 0.24);
        }
      }
    }
    for (const q of this.walk) {
      const nx = q.s + q.v * (q.pace ?? 1) * q.d * dt;
      let go = true;
      if (!g)
        for (const c of R.cross)
          if (!c.minor) {
            const d = (c.s - q.s) * q.d;
            if (d > c.hw && d < c.hw + 1 + (q.hold ?? q.r) * 1.6) go = false;
          }
      q.go = go;
      if (go) {
        q.s = nx;
        q.ph += (q.v * (q.pace ?? 1) * dt) / 1.45;
      }
      if (q.s > hi) q.s = lo;
      if (q.s < lo) q.s = hi;
    }
    if (this.ways && (this.due = (this.due || 0) + dt) > 0.09) {
      giveWay(this.walk, q => this.foot(q)[0], this.due, this.ways);
      this.due = 0;
    }
  }
  /** lateral position and height of someone on foot */
  foot(q) {
    const A = this.R.layout(q.s),
      B = q.side < 0 ? A : A.slice().reverse();
    let l = B.find(a => a.t === 'foot') || B[0];
    const w = l.x1 - l.x0,
      m = Math.min(0.45, w * 0.2);
    const f = q.f + (q.ox || 0) / Math.max(1, w - 2 * m);
    let x = Math.max(
      l.x0 + 0.3,
      Math.min(
        l.x1 - 0.3,
        l.x0 + (this.ways ? this.ways(q.side, q.s, f) : m + (w - 2 * m) * f) + (q.dodge || 0),
      ),
    );
    const c = this.R.cross.find(c => {
      const a = armOf(c, q.side);
      return a && Math.abs(q.s - c.s - a.o) < a.hw + 0.5;
    });
    let y = 0.15;
    if (c) {
      const a = armOf(c, q.side),
        d = a.hw + 0.1 - Math.abs(q.s - c.s - a.o);
      y = d > 0 ? Math.max(0, 0.15 - d * 0.5) : 0.15;
    }
    x = roundX(this.R, q.s, x, 0).x;
    if (slips(this.R)?.at(...this.R.path.pos(q.s, x))) y = 0;
    return [x, y];
  }
  /** a time near now that stays within this round of the lights, as everyone crosses back in the next */
  within(dt) {
    const p = this.t % CYC;
    return Math.max(-p, Math.min(CYC - 0.001 - p, dt));
  }
  crosser(q, t = this.t + (q.ahead || 0)) {
    const A = this.R.layout(q.c.s + q.e * (q.c.hw + 0.1));
    let i = 0,
      a = -this.R.bl,
      b = this.R.bl;
    while (i < A.length && A[i].h) a = A[i++].x1;
    i = A.length - 1;
    while (i >= 0 && A[i].h) b = A[i--].x0;
    const tc = t % CYC,
      T = CYC - GREEN - AMB,
      p = tc - GREEN - AMB,
      n = Math.floor(t / CYC) % 2 ? -1 : 1,
      o2 = (q.back ?? q.r) * 2.6,
      W = b - a + 2.4 + o2 * 2,
      dl = q.dl * 0.5,
      v = Math.max(q.v, W / (T - dl - 0.6)),
      f = Math.max(0, Math.min(W, (p - dl) * v)),
      D = q.d * n,
      x = D > 0 ? a - 1.2 - o2 + f : b + 1.2 + o2 - f,
      mv = f > 0 && f < W,
      g = Math.min(1, Math.max(0, tc - 0.5 - q.r * 3) / 0.9);
    const k = Math.min(x - a, b - x);
    return {
      s: q.c.s + q.e * (q.c.hw + 2.1 + q.o),
      x,
      y: k < 0 ? 0.15 : Math.max(0, 0.15 - k * 0.6),
      D,
      mv,
      turn: g * g * (3 - 2 * g),
      ph: q.ph + f / 1.45,
    };
  }
}
