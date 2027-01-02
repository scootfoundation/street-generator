// Where the sun is. On streets laid out by the compass it is the real one; elsewhere it is set by eye against the street.
import { siteOf } from './real/landmarks.js';
const R = Math.PI / 180;
/** day of the year: 2 January south of the equator, 2 July north of it, when evenings are long */
const SUMMER = lat => (lat < 0 ? 2 : 183);
/** direction to the sun, x east, y up, z south, at a solar hour (12 = highest) */
export function solar(lat, day, hour) {
  const dec = -23.44 * R * Math.cos((2 * Math.PI * (day + 10)) / 365);
  const a = (hour - 12) * 15 * R;
  const f = lat * R;
  const north = Math.cos(f) * Math.sin(dec) - Math.sin(f) * Math.cos(dec) * Math.cos(a);
  return [
    -Math.sin(a) * Math.cos(dec),
    Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(a),
    -north,
  ];
}
/** the sun over street S; u runs from early morning (0) to evening (1) */
export function sunOver(S, u) {
  if (S.st.sunFrom) {
    // put where a picture wants it, real or not: [compass bearing, height], in degrees
    const [b, h] = S.st.sunFrom.map(v => v * R);
    return [Math.sin(b) * Math.cos(h), Math.sin(h), -Math.cos(b) * Math.cos(h)];
  }
  const at = S.st.lots === 'valley' && siteOf(S.st);
  if (at) return solar(at.lat, SUMMER(at.lat), 6 + u * 12.5);
  const f = S.path.at(S.L / 2);
  const az = Math.atan2(f.tx, f.tz) + 1.6 - u * 3.6;
  const late = Math.min(1, Math.max(0, (u - 0.85) / 0.13)); // low enough at the end for golden hour
  const el = 0.28 + Math.sin(u * Math.PI) * 0.78 - 0.12 * late * late;
  return [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
}
/** where the sun went down, for dusk pictures: Dominion Road shows a winter dusk, when it sets well north of west, in view up the street */
export function sunsetOver(S, now) {
  const at = S.st.lots === 'valley' && siteOf(S.st);
  if (!at) return now;
  const [x, , z] = solar(at.lat, 172, 17);
  const l = Math.hypot(x, z);
  return [x / l, 0.05, z / l];
}
