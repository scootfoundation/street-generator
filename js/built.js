// What a proposal builds new, found by comparing it with the street as it is today. New things are a few years old and looked after;
// what the proposal leaves alone is worn exactly as it is today, so the comparison stays fair.
import { resolve } from './model.js';

/** materials with a cleaner, newer version to use where a strip is new */
const NEWER = /^(bike|bus)$/;

/** R: a resolved street. SURF: surface of each strip type. */
export function builtNew(R, SURF) {
  const { st } = R;
  const today = R.ver !== 'before' && st.ver.before ? resolve(st, 'before') : null;
  const same = (a, b) => a.t === b.t || !!a.h === !!b.h && SURF[a.t] === SURF[b.t];
  return {
    /** is strip q new at s? */
    strip(s, q) {
      if (!today) return false;
      const x = (q.x0 + q.x1) / 2, was = today.layout(s).find(l => x >= l.x0 && x < l.x1);
      return !was || !same(was, q);
    },
    /** is the kerb at (s, x) new, or moved from where it is today? */
    kerb(s, x) {
      if (!today) return false;
      const A = today.layout(s);
      for (let i = 1; i < A.length; i++) if (!A[i].h !== !A[i - 1].h && Math.abs(A[i].x0 - x) < .15) return false;
      return true;
    },
    /** surface of strip q at s, in its newer version where it is new */
    surf(q, s) { const m = SURF[q.t]; return NEWER.test(m) && this.strip(s, q) ? m + '_fresh' : m; },
  };
}
