// Today and the proposal are two drawings of one place. What the design does not touch must come out the same in both, so it may
// not share the street's run of random numbers: that run shifts as soon as the design has one thing more or less in it.
import { chance } from './strewn.js';

/** random numbers of its own for each thing along one arm of a side street. c: the side street. side: -1 or 1 */
export const ownRoll = (c, side) => (u, e) => ownAt(c.s + side * 1000, u * 10 + e);

/** random numbers of its own for a thing that stands at x, z */
export const ownAt = (x, z) => {
  let n = 17;
  return () => chance(Math.round(x * 10) / 10, Math.round(z * 10) / 10, n++);
};

/** width(s, left): how wide the footway in front of the shops is, or was before the work if that is less. The shops are not
 * rebuilt, so their verandahs keep their depth when the footpath is widened.
 * today: the street as it is, from resolve() */
export function standing(R, today) {
  const all = [R.layout, today.layout];
  return (s, left) =>
    Math.min(
      ...all.map(layout => {
        const A = layout(s);
        return left ? A[0].x1 + R.bl : R.bl - A.at(-1).x0;
      }),
    );
}
