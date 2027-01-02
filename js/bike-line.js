// Where in its lane a bike rides. Pure numbers.
export const GRIP = 0.3; // half the width of a bike, at the handlebars, metres
const GUTTER = 0.45; // room left beside a kerb: the dished strip, which nobody rides in, and a little more

/** the part of bike lane l where the middle of a bike may be, as [from, to]. A: all strips there, from left to right */
export function bikeRoom(A, l) {
  const i = A.findIndex(q => q.t === l.t && q.x0 === l.x0), edge = n => GRIP + (!n || n.h ? GUTTER : 0.1);
  const a = l.x0 + edge(A[i - 1]), b = l.x1 - edge(A[i + 1]);
  return a < b ? [a, b] : [(a + b) / 2, (a + b) / 2]; // too narrow to choose: between the two
}
/** how far across this rider goes. j: their own habit, -0.35 to 0.35 */
export function bikeLine(A, l, j) {
  const [a, b] = bikeRoom(A, l);
  return Math.max(a, Math.min(b, (a + b) / 2 + j));
}
