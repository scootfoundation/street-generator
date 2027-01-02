// What stands on each type of strip: one function each, named after the type in model.js. c has the drawing tools (tools.js) and:
//   q, i      the strip and its place in T, all the strips here
//   X(s, f)   across the street at s: the middle of the strip, or the part f of the way over
//   r(s)      the strip's own edges there
//   side      1 on the right of the street, -1 on the left
//   inner     which of its edges is nearest the carriageway: 0 or 1
//   loop(g, from, f, m)   calls f(s, k) every g metres, keeping m metres clear of junctions
// Light rail has its own in lightrail.js, and Auckland in places/auckland.js.
import { outside } from '../street-life.js';
import { onDrive, works } from './yard-drives.js';
import { CARS, SHED, hex } from './out.js';
import { chance } from '../strewn.js';
import { drift } from '../drift.js';
import { nativeBed, IN_POT } from '../places/auckland-flax.js';

/** is there nothing but houses on this side of the street here? Then nobody puts out tables, pots or boards */
const homesHere = ({ R, mid, side }) => R.area.beside(mid, side) === 'suburb';

export const STREET_STRIPS = {
  berm(c) {
    const { X, loop, rnd, side, tree } = c;
    loop(
      15,
      side > 0 ? 4 : 9,
      (s, k) => {
        if (chance(k, side, 61) < 0.5 && !onDrive(c.R, s, side, 1.2))
          tree(s, X(s, 0.5), 0.14, 0.62 + rnd() * 0.25);
      },
      7,
    );
  },
  furn(c) {
    const { X, grid, loop, near, neat, ny, person, placeSide, r, rnd, side, strew, tree } = c;
    loop(
      8,
      2,
      (s, k) => {
        const x = X(s),
          h = Math.min(0.75, r(s).w / 2 - 0.25);
        if (h < 0.3) return;
        grid('soil', [s - 0.75, s + 0.75], () => [x - h, x + h], 0.158);
        tree(s, x, 0.14);
        if (ny && chance(k, side, 21) < 0.7) strew('treeguard', s, x, -side, 1, 1, 0.155);
        if (chance(k, side, 22) < (neat ? 0.15 : 0.3)) strew('leafspot', s + 0.3, x, -side, 0.8, 1, 0.16);
      },
      7,
    );
    loop(
      8,
      6,
      (s, k) => {
        const x = X(s),
          m = ((k % 4) + 4) % 4;
        if (rnd() < 0.3 && !near(s + 2, 6.8))
          placeSide(['hydrant', 'mailbox', 'cabinet'][(rnd() * 3) | 0], s + 2, x, 0.15, side);
        if (m === 0) {
          placeSide('bench', s, x, 0.15, side);
          if (rnd() < 0.6) person(s + 0.4, x, 0.15, side > 0 ? (Math.PI / 2) * -1 : Math.PI / 2, 'sit', 1);
        } else if (m === 1) {
          for (let j = 0; j < 3; j++) {
            placeSide('rack', s - 1 + j, x, 0.15, 1);
            if (rnd() < 0.75)
              placeSide('bike', s - 0.85 + j, x, 0.15, rnd() < 0.5 ? 1 : -1, 1, hex(CARS[(rnd() * 10) | 0]));
          }
        } else if (m === 2) placeSide('planter', s, x, 0.15, side);
        else if (rnd() < 0.5) placeSide('bin', s, x, 0.15, side);
        else if (ny && !neat && chance(k, side, 27) < 0.3)
          strew(chance(k, side, 23) < 0.5 ? 'rubbish' : 'rubbish2', s, x, -side, 1, 1, 0.15);
      },
      6.8,
    );
  },
  plaza(c) {
    const { X, inner, loop, near, person, placeSide, r, rnd, side, st, tree } = c;
    loop(13.5, 4, (s, k) => tree(s, X(s, inner ? 0.2 : 0.8), 0.15, 0.9), 9);
    loop(
      4.5,
      1,
      (s, k) => {
        const m = ((k % 6) + 6) % 6,
          x = X(s, 0.5);
        if (m === 2 && r(s).w > 3) {
          placeSide('canopy', s, x, 0.15, 1, [1, 1, 1], undefined, k & 3);
          for (const a of [-1, 1]) person(s + a * 0.7, x + 0.3 * a, 0.15, a > 0 ? 3.1 : 0, 'talk');
          placeSide('stall', s + 0.6, x, 0.15, side);
          return;
        }
        if (m === 5) {
          for (let j = 0; j < 4; j++) {
            const z = s - 1.5 + j * 0.9;
            placeSide('rack', z, x, 0.15, 1);
            for (const e of [-0.16, 0.16])
              if (rnd() < 0.6)
                placeSide('bike', z + e, x, 0.15, e > 0 ? 1 : -1, 1, hex(CARS[(rnd() * 10) | 0]));
          }
          return;
        }
        const n = r(s).w > 3.4 ? 2 : 1;
        for (let j = 0; j < n; j++) {
          const xx = X(s, n > 1 ? 0.28 + j * 0.44 : 0.5),
            z = s + (!j ? 0 : near(s + 1.6, 5.4) ? -1.2 : 1.6);
          placeSide('cafe', z, xx, 0.15, rnd() < 0.5 ? 1 : -1, 1);
          if (rnd() < 0.45) placeSide('brolly', z, xx, 0.15, 1, 1, hex(SHED[(rnd() * 5) | 0]));
          for (const a of [-1, 1])
            if (rnd() < st.busy) person(z, xx + a * 0.84, 0.15, a > 0 ? Math.PI / 2 : -Math.PI / 2, 'sit', 2);
        }
      },
      6,
    );
    loop(
      3,
      1.5,
      (s, k) => {
        if (k % 3) placeSide('planter', s, X(s, inner ? 0.92 : 0.08), 0.15, side);
      },
      7,
    );
  },
  green(c) {
    const { W, X, i, loop, mid, nz, o, plantAt, r, rnd, tree } = c;
    const wd = r(mid).w,
      n = Math.max(1, Math.round(wd / 0.5));
    if (nz) loop(4, 2, s => nativeBed(o, W, s - 2, s + 2, X, wd / 2 - 0.08, 0.1), 7);
    else
      loop(
        0.5,
        0.2,
        s => {
          for (let j = 0; j < n; j++) {
            const f = (j + 0.5) / n,
              e = Math.abs(f - 0.5) * 2,
              [m, t, h] = drift(s, f * wd + i * 9, n > 2 ? e : 0.5, rnd());
            plantAt(m, s + (rnd() - 0.5) * 0.3, X(s, 0.5 + (f - 0.5) * 0.9) + (rnd() - 0.5) * 0.2, 0.1, t, h);
          }
        },
        7,
      );
    loop(7.6, 3, s => tree(s, X(s), 0.1, 0.95), 5.5);
  },
  foot(c) {
    const { R, T, X, bl, i, loop, nz, person, placeSide, plantAt, r, rnd, side, st } = c;
    const B = f => X(s0, side > 0 ? 1 - f : f);
    let s0 = 0;
    const edge = i === 0 || i === T.length - 1;
    if (edge && outside(R) && !homesHere(c)) {
      loop(
        7.5,
        2.5,
        s => {
          s0 = s;
          const z = rnd();
          if (z < 0.34) {
            placeSide('pot', s, B(0.1), 0.15, 1);
            plantAt(
              rnd() < 0.6 ? (nz ? 'plant_flaxlow' : 'plant_shrub') : nz ? 'plant_rengarenga' : 'plant_grass',
              s,
              B(0.1),
              nz ? IN_POT : 0.58,
              1.05,
              nz ? 1.1 : 1.3,
            );
          } else if (z < 0.46) placeSide('board', s, B(0.2), 0.15, 1);
          else if (z < 0.6) {
            const cx = side * (bl - 1.15);
            placeSide('cafe', s, cx, 0.15, 1, 0.95);
            for (const a of [-1, 1])
              if (rnd() < st.busy)
                person(s, cx + a * 0.8, 0.15, a > 0 ? Math.PI / 2 : -Math.PI / 2, 'sit', 2);
          }
        },
        6,
      );
      loop(
        5.2,
        1,
        s => {
          s0 = s;
          if (rnd() > st.busy) return;
          const w = r(s).w,
            f = 0.25 + rnd() * Math.max(0, Math.min(0.57, 1 - 0.85 / w - 0.25)),
            n = rnd() < 0.3 ? 1 : rnd() < 0.7 ? 2 : 3,
            a0 = rnd() * 6.3;
          for (let j = 0; j < n; j++) {
            const a = a0 + (j / n) * 6.283;
            person(
              s + Math.cos(a) * 0.6,
              B(f) + Math.sin(a) * 0.6,
              0.15,
              Math.atan2(-Math.sin(a), -Math.cos(a)),
              n > 1 ? 'talk' : 'idle',
              0,
              1,
            );
          }
        },
        7,
      );
    }
  },
  park(c) {
    const { X, loop, place, q, rnd } = c;
    loop(
      5.9,
      1,
      (s, k) => {
        if (
          rnd() < (works(c.R) ? 0.55 : c.R.area.kind === 'suburb' ? 0.34 : 0.88) &&
          !onDrive(c.R, s, X(s), 2.7)
        )
          place(
            rnd() < 0.42 ? 'hybrid' : rnd() < 0.35 ? 'sedan' : rnd() < 0.75 ? 'suv' : 'van', // restock() decides which it is
            s,
            X(s) + (rnd() - 0.5) * 0.15,
            0,
            q.d,
            1,
            hex(CARS[(rnd() * 10) | 0]),
          );
      },
      8.5,
    );
  },
  buf(c) {
    const { X, loop, place } = c;
    loop(3, 0, s => place('post', s, X(s), 0, 1), 7);
  },
  stop(c) {
    const { X, inner, loop, near, person, placeSide, rnd, side, tree } = c;
    loop(
      26,
      9,
      s => {
        placeSide('shelter', s, X(s, inner ? 0.3 : 0.7), 0.15, -side);
        for (let j = 0; j < 4; j++)
          person(
            s - 3 + rnd() * 8,
            X(s, 0.3 + rnd() * 0.4),
            0.15,
            (side * Math.PI) / 2 + (rnd() - 0.5) * 1.5,
            ['look', 'phone', 'idle', 'text'][j],
          );
        if (!near(s + 11, 8)) tree(s + 11, X(s), 0.15, 0.8);
        if (!near(s + 7, 8.5)) placeSide('bench', s + 7, X(s), 0.15, -side);
      },
      12,
    );
  },
  dine(c) {
    const { X, loop, person, place, placeSide, r, rnd, side, st } = c;
    loop(
      7.2,
      2,
      (s, k) => {
        if (((k % 5) + 5) % 5 === 4) {
          placeSide('planter', s - 1.5, X(s), 0.15, side);
          placeSide('planter', s, X(s), 0.15, side);
          placeSide('planter', s + 1.5, X(s), 0.15, side);
          return;
        }
        place('dineshed', s, X(s), 0.15, 1, [Math.min(1.25, r(s).w / 2.6), 1, 1]);
        for (const z of [-2, 0, 2]) {
          placeSide('cafe', s + z, X(s), 0.15, 1, 0.92);
          for (const a of [-1, 1])
            if (rnd() < st.busy)
              person(s + z, X(s) + a * 0.78, 0.15, a > 0 ? Math.PI / 2 : -Math.PI / 2, 'sit', 2);
        }
      },
      8,
    );
  },
  med(c) {
    const { X, loop, mid, placeSide, r } = c;
    if (r(mid).w > 1.2) loop(12, 5, s => placeSide('planter', s, X(s), 0.15, 1), 9);
  },
};
