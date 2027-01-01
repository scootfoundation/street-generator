// Who sits and stands inside vehicles. A vehicle model only records where its places are; the view then puts the same
// people there as on the pavement. Distances are metres in the vehicle's own space: z ahead, y up, x across.
/** note a place on model part X: floor height y under it, facing `face`, and how often it is taken (1 = always, the driver) */
export const place = (X, x, y, z, sit = 1, often = 1, face = 0, size = 1) => { (X.places ||= []).push({ x, y, z, sit, often, face, size }); return X };
/** the places in a finished model */
export const placesIn = P => (P || []).flatMap(p => p.g.userData.places || []);

const roll = n => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x) };
/** everyone riding in this street. at(): [x, z, forward x, forward z] of the vehicle part, or nothing while it is out of sight */
export function riders(view) {
  const out = [], fill = (P, v, k, at) => placesIn(P).forEach((q, i) => { const r = roll(i * 7.3 + k * 31.7); if (r < q.often) out.push({ in: q, at, v, r: roll(r * 91 + i) }) }); let k = 0;
  for (const n in view.dyn) if (n !== 'rider') for (const v of view.dyn[n].l) fill(view.props[n === 'bus' && view.S.st.drive === 'left' ? 'busL' : n], v, ++k, () => v.hid || v.far ? null : v.at); // from far off the windows are dark
  for (const T of view.trams || []) for (const m of T.im) T.l.forEach((v, i) => fill(m.P, v, ++k, () => v.hid ? null : m.at[i]));
  return out;
}
