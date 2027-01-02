// What stands along the kerb whatever strips a street has: lights, traffic signals, and trees where nothing else is planted.
import { AKL, kerbTree, lampSpot } from '../places/auckland.js';
import { medianSignals } from '../places/auckland-arterial.js';
import { chance } from '../strewn.js';
import { namePlates } from '../signs.js';
import { poleColour, signalSigns } from '../places/auckland-signage.js';

export function kerbside(c) {
  const {
    R,
    T,
    W,
    akl,
    at,
    blocks,
    c0,
    c1,
    dir,
    grid,
    lampAt,
    loop,
    neat,
    ny,
    nz,
    o,
    place,
    placeSide,
    sa,
    sb,
    st,
    strew,
    tree,
  } = c;
  if (akl) medianSignals(c, 'signalmid', s => poleColour(...W(s, 0, 0).filter((_, i) => i !== 1), nz));
  for (const side of [-1, 1]) {
    // street lights, always present
    const E = s => {
      const A = at(s),
        B = side < 0 ? blocks[0] : blocks.at(-1);
      if (!B || (side < 0 ? B.a !== 0 : B.b !== A.length - 1)) return null;
      return side < 0 ? A[B.b].x1 - 0.55 : A[B.a].x0 + 0.55;
    };
    const lit = [
      [c0, sa + 1.2],
      [c1, sb - 1.2],
    ]
      .filter(([c]) => c && !c.minor)
      .map(q => q[1]); // at a junction the signal poles carry the light
    loop(
      34,
      side < 0 ? (akl ? 31 : 6) : 23,
      s => {
        const x = E(s);
        if (x == null || lit.some(l => Math.abs(l - s) <= 12)) return;
        const clear = akl ? lampSpot(o, (q, out) => W(q, (E(q) ?? x) - side * out, 0), s) : s;
        lampAt(clear, E(clear) ?? x, side);
      },
      5.4,
    );
    if (c0 || c1)
      for (const [c, s, d] of [
        [c0, sa + 1.2, 1],
        [c1, sb - 1.2, -1],
      ])
        if (c && !c.minor) {
          const edge = E(s),
            x = edge == null ? null : edge + side * 0.35; // far enough back for its base plate to clear the kerb
          if (x != null) {
            const face = side < 0 ? 1 : -1,
              arm = side * d > 0, // on the near side of the junction for traffic on this side of the road
              over = arm && !T.some(q => /^(track|plat)/.test(q.t)), // a mast arm would foul the tram wires
              p = W(s, x, 0.15);
            const pole = akl ? (over ? AKL.signal : 'signalnz0') : 'signal';
            placeSide(pole, s, x, 0.15, face, 1, akl ? poleColour(p[0], p[2], nz) : undefined);
            if (!akl) placeSide('siglamp', s, x, 0.15, face);
            else if (arm) placeSide('siglampnz', s, x, 0.15, face);
            else {
              const s9 = s + d * 9, // the other two corners are lit by a column of their own
                x9 = E(s9);
              if (x9 != null && s9 > sa && s9 < sb) lampAt(s9, x9, side);
            }
            place(akl ? 'signalpednz' : 'signalped', s, x, 0.15, -d); // faces the people crossing the side street
            if (nz) signalSigns(o, R, c, s, x, side, d, arm);
            else if (!R.geo) {
              const e = dir(s, face);
              namePlates(o, p, e, [-e[1], e[0]], R.cross.indexOf(c));
            }
            const s8 = s + d * 7.4,
              x8 = E(s8);
            if (x8 != null && !akl) placeSide('bin', s8, x8 + side * 0.25, 0.15, side);
          }
        }
    if (akl && T.some(q => q.t === 'plat'))
      loop(
        10.5,
        side < 0 ? 4 : 8,
        s => {
          const x = E(s);
          if (x == null || (st.lots === 'valley' && side > 0 && s > 164 && s < 184)) return; // the opening view looks along here
          if (!kerbTree(o, W(s, x - side * 0.1, 0.14))) return;
          grid(
            'soil',
            [s - 0.6, s + 0.6],
            () => [x - 0.42, x + 0.24].map(v => (side < 0 ? 2 * x - v : v)).sort((a, b) => a - b),
            0.158,
          );
          strew('leafspot', s + 0.3, x, -side, 0.7, 1, 0.16);
        },
        8,
      );
    if (
      !R.geo &&
      !T.some(q => q.t === 'peak' || q.t === 'plat' || (q.t === 'furn' && q.x0 > 0 === side > 0)) &&
      blocks.length
    )
      loop(
        17,
        3,
        s => {
          const x = E(s);
          if (x != null && !T.some(q => /plaza|green|dine/.test(q.t) && q.x0 > 0 === side > 0)) {
            if (ny) {
              grid('soil', [s - 0.7, s + 0.7], () => [x - 0.5, x + 0.5], 0.158);
              if (chance(s, side, 24) < 0.6) strew('treeguard', s, x, -side, 0.93, 1, 0.155);
              if (chance(s, side, 25) < (neat ? 0 : 0.12))
                strew(chance(s, side, 26) < 0.5 ? 'rubbish' : 'rubbish2', s + 3.4, x, -side, 1, 1, 0.15);
            }
            tree(s, x, 0.14, 0.8);
          }
        },
        8,
      );
  }
}
