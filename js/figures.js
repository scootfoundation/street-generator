// Who sits and stands inside vehicles. A vehicle model only records where its places are; the view then puts the same
// people there as on the pavement. Distances are metres in the vehicle's own space: z ahead, y up, x across.
import { POSE } from './poses.js';
/** note a place on model part X: floor height y under it, sit: 0 standing, 1 sitting, 2 at the controls (upright with both hands ahead, as on a bike), facing `face`, and how often it is taken (1 = always, the driver) */
export const place = (X, x, y, z, sit = 1, often = 1, face = 0, size = 1) => { (X.places ||= []).push({ x, y, z, sit, often, face, size }); return X };
/** the places in a finished model */
export const placesIn = P => (P || []).flatMap(p => p.g.userData.places || []);

/** half the width inside, for vehicles wide enough to move people in: past this they would come through the side */
export const ROOM = { tram: 1.24, bus: 1.2 };
/** how far somebody reaches to either side, sitting and standing: [[-x, +x], [-x, +x]]. P: points of all poses, four numbers each; n: points in one */
export const reachOf = (P, n) => [POSE.sit, POSE.idle].map(([from, count]) => { let a = 0, b = 0; for (let i = from * n; i < (from + count) * n; i++) { a = Math.min(a, P[i * 4]); b = Math.max(b, P[i * 4]) } return [a, b] });
/** how big somebody with the number r is drawn */
export const sizeOf = q => (.96 + q.r * .07) * (q.in?.size || 1);
/** does somebody in this place drive a bus or a tram, and so wear a uniform? The driver's is the only place there that is always taken */
export const atWheel = q => q.in?.often === 1 && /^(bus|tram)$/.test(q.v?.k);
/** where across the vehicle somebody has to be so that no elbow or foot goes through its side */
export function keepInside(q, reach) {
  const room = ROOM[q.v?.k], o = q.in; if (!room || !reach) return o.x; const k = sizeOf(q); let [a, b] = reach[o.sit ? 0 : 1]; if (o.face) { const r = Math.max(-a, b); a = -r; b = r }
  return Math.max(-room - a * k, Math.min(room - b * k, o.x));
}

const roll = n => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x) };
/** everyone riding in this street. at(): [x, z, forward x, forward z] of the vehicle part, or nothing while it is out of sight */
export function riders(view) {
  const out = [], fill = (P, v, k, at) => placesIn(P).forEach((q, i) => { const r = roll(i * 7.3 + k * 31.7); if (r < q.often) out.push({ in: q, at, v, r: roll(r * 91 + i), x: q.x }) }); let k = 0;
  for (const n in view.dyn) if (n !== 'rider') for (const v of view.dyn[n].l) fill(view.props[n === 'bus' && view.S.st.drive === 'left' ? 'busL' : n], v, ++k, () => v.off || v.far ? null : v.at); // from far off the windows are dark
  for (const T of view.trams || []) for (const m of T.im) T.l.forEach((v, i) => fill(m.P, v, ++k, () => v.off ? null : m.at[i]));
  return out;
}
