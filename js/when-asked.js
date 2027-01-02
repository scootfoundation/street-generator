// Shapes that are made when a street first asks for one, so that a street without them waits for nothing and holds nothing.
// Until then they don't show in a list of what there is: `for (const k in props)` passes over them.

/** P[k] is what make() gives, the first time anyone reads it, and stays so */
export const whenAsked = (P, k, make) =>
  Object.defineProperty(P, k, {
    configurable: true,
    enumerable: false,
    get() {
      const value = make();
      Object.defineProperty(P, k, { value, enumerable: true, writable: true, configurable: true });
      return value;
    },
  });

/** the same for a changed copy of a list: what from has not made yet, to makes when asked, changed by change(k, value) */
export function askedToo(from, to, change) {
  for (const k of Object.getOwnPropertyNames(from))
    if (!Object.getOwnPropertyDescriptor(from, k).enumerable) whenAsked(to, k, () => change(k, from[k]));
  return to;
}
