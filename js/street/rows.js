// The rows of buildings along a street that is made up, and round the corners of its side streets.
import { AKL_LOTS } from '../places/auckland-lots.js';
import { aklBuild, aklPick } from '../places/auckland-buildings.js';
import { armOf, resolve, rng } from '../model.js';
import { building } from '../buildings.js';
import { denseRow } from '../places/auckland-dense.js';
import { siteOf } from '../real/landmarks.js';
import { standing } from '../same.js';
import { surveyed } from '../around/survey.js';

export function buildingRows(tools) {
  const { FAR, L, R, S0, S1, akl, bl, cross, o, path, st } = tools;
  const pickB = (cfg, r, corner) =>
      /^akl/.test(cfg.mix) ? aklPick(cfg, r, corner) : building.pick(cfg, r, corner),
    buildB = (o, a) => {
      const f = () => (a.q.akl ? aklBuild(o, a) : building(o, a));
      a.q.style === 'yard'
        ? f()
        : o.seat(
            a.q.akl ? a : { ...a, k: 0, much: /modern|post/.test(a.q.k) ? 0.006 : 0.03 },
            f,
            a.q.k === 'villa',
          );
    };
  const B = st.build,
    DEP = 22,
    walkway = standing(R, R.ver === 'after' ? resolve(st, 'before') : R);
  for (const side of [-1, 1]) {
    const cfg = B[side < 0 ? 'L' : 'R'],
      sides = cross.filter(c => armOf(c, side)),
      edges = [
        S0,
        ...sides.flatMap(c => {
          const A = armOf(c, side);
          return [c.s + A.o - A.hw - A.fw, c.s + A.o + A.hw + A.fw];
        }),
        S1,
      ];
    for (let e = 0; e < edges.length; e += 2) {
      const a = edges[e],
        b = edges[e + 1];
      if (b - a < 7) continue;
      const br = rng(st.seed * 97 + e * 13 + (side > 0 ? 7 : 0));
      const ca = e > 0,
        cb = e < edges.length - 2,
        Aa = ca && armOf(sides[e / 2 - 1], side),
        Ab = cb && armOf(sides[e / 2], side),
        skew = s => {
          const fa = Aa ? Aa.k : 0,
            fb = Ab ? Ab.k : 0;
          return Aa && Ab
            ? fa + ((fb - fa) * (s - a)) / (b - a)
            : Aa
              ? fa * Math.max(0, 1 - (s - a) / 70)
              : Ab
                ? fb * Math.max(0, 1 - (b - s) / 70)
                : 0;
        };
      let s = a,
        E = b;
      const lots = [],
        tail = [];
      // a known stretch: its own buildings where they stand, open ground between them, and the usual mix beyond
      const J = akl && AKL_LOTS[st.lots] && cross.find(c => !c.ghost && !c.minor),
        mapped = J && !st.dense && surveyed(siteOf(st));
      if (J) {
        const all = AKL_LOTS[st.lots][side < 0 ? 'L' : 'R'],
          o0 = J.s + J.arms[1].o,
          fix = all.map(q => ({ ...q, s: q.a + o0, e: q.b + o0 })).filter(q => q.s > a - 4 && q.e < b + 4),
          gap = (p, q) => {
            if (q - p > 0.1) lots.push({ akl: 1, k: 'shops', style: 'yard', w: q - p, s: p, e: q });
          };
        if (fix.length) {
          const lo = all[0].a + o0,
            hi = all.at(-1).b + o0,
            f0 = fix[0],
            f1 = fix.at(-1);
          if (f0.s - a < 2.5) f0.s = a;
          if (b - f1.e < 2.5) f1.e = b;
          fix.forEach((q, i) => {
            if (i && q.s - fix[i - 1].e < 1.6) q.s = fix[i - 1].e;
          });
          let t = a;
          if (f0.s - a > 2.5 && a < lo - 30 && !mapped) {
            E = f0.s;
            while (E - t > 5) {
              const q = pickB(cfg, br, false);
              let w = E - t - q.w < 6 ? Math.min(34, E - t) : q.w;
              lots.push({ ...q, s: t, e: t + w });
              t += w;
            }
          }
          fix.forEach((q, i) => {
            if (i || a >= lo - 30) gap(t, q.s);
            lots.push({ ...q, w: q.e - q.s });
            t = q.e;
          });
          s = t;
          E = b;
          if (b <= hi + 30 || mapped) {
            if (b <= hi + 30) gap(s, b);
            s = b;
          }
        }
      }
      if (J && mapped && s === a) s = E; // past the shops the real houses stand here, drawn with the neighbourhood
      while (E - s > 5) {
        const q = pickB(cfg, br, s === a && ca);
        let w = q.w;
        if (E - s - w < 6) w = E - s;
        w = Math.min(w, 34);
        lots.push({ ...q, s, e: s + w });
        s += w;
      }
      lots.push(...tail);
      if (st.dense)
        denseRow(o, {
          R,
          lots,
          side,
          skew,
          mid: J ? J.s : L / 2,
          rnd: rng(st.seed * 53 + e * 7 + (side > 0 ? 3 : 0)),
          ends: [ca, cb],
        });
      lots.forEach((q, i) => {
        const left = side < 0,
          sO = left ? q.s : q.e,
          sE = left ? q.e : q.s,
          p = path.pos(sO, side * bl),
          r = path.pos(sE, side * bl),
          w = Math.hypot(r[0] - p[0], r[1] - p[1]),
          U = [(r[0] - p[0]) / w, (r[1] - p[1]) / w],
          N = [-U[1], U[0]];
        const first = i === 0 && ca,
          last = i === lots.length - 1 && cb;
        buildB(o, {
          O: p,
          U,
          N,
          w,
          d: DEP,
          q,
          k: skew(first ? q.s : last ? q.e : (q.s + q.e) / 2) * (left ? 1 : -1),
          rnd: rng((br() * 1e6) | 0),
          openL: left ? first : last,
          openR: left ? last : first,
          far: q.s < -60 || q.s > L + 60,
          walk: akl
            ? Math.min(
                ...[q.s, (q.s + q.e) / 2, q.e].map(s => walkway(Math.max(0.1, Math.min(L - 0.1, s)), left)),
              )
            : undefined,
        });
      });
      // rows of houses along the side streets
      if (!st.lots)
        for (const [on, c0, sg, A] of [
          [ca, a, 1, Aa],
          [cb, b, -1, Ab],
        ])
          if (on) {
            const cs = x => c0 + A.k * (Math.abs(x) - bl);
            let u = DEP + 1;
            while (u < FAR - 8) {
              const q = pickB(
                  {
                    mix: /^akl/.test(cfg.mix)
                      ? 'aklvilla'
                      : cfg.mix === 'tower' || cfg.mix === 'avenue'
                        ? 'walkup'
                        : cfg.mix,
                    min: 3,
                    max: Math.min(7, cfg.max),
                  },
                  br,
                ),
                w = q.w,
                x = side * (bl + u),
                x2 = side * (bl + u + w),
                flip = sg > 0 === side > 0,
                p = path.pos(cs(flip ? x2 : x), flip ? x2 : x),
                r = path.pos(cs(flip ? x : x2), flip ? x : x2),
                U = [(r[0] - p[0]) / w / A.m, (r[1] - p[1]) / w / A.m],
                N = [-U[1], U[0]];
              buildB(o, {
                O: p,
                U,
                N,
                w,
                d: 15,
                q: { ...q, shop: false },
                rnd: rng((br() * 1e6) | 0),
                far: true,
              });
              u += w;
            }
          }
    }
  }
}
