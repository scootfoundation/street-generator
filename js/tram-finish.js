// What the sides of a tram, and of Auckland's buses, are made of: satin paint and lightly tinted safety glass. Both sit in street dust all day,
// so they catch the light softly and do not mirror the platform as a showroom car would.
const SATIN = { clearcoat: 0.45, clearcoatRoughness: 0.28 };
const PANE = { roughness: 0.12, specularIntensity: 0.45 };
// The side windows of Auckland's buses are tinted nearly black: by day they mirror the street and hide most of what is inside.
const TINTED = '#4d5558';

/** live materials, made from the ones cars use */
export function tramFinish(M) {
  Object.assign((M.trampaint = M.paint.clone()), SATIN);
  Object.assign((M.trampane = M.vpane.clone()), { roughness: PANE.roughness, envMapIntensity: 0.8, opacity: 0.5 });
  Object.assign((M.busglass = M.vpane.clone()), { opacity: 0.8 }).color.set('#0b0f12');
}

/** the name of the car material a tram or bus material is based on, for the finished picture */
export const tramBase = k => ({ trampaint: 'paint', trampane: 'vpane', busglass: 'vpane' })[k] || k;

/** path-tracer material q, already set up as its car version, toned down for a tram or tinted for a bus */
export const dull = (q, k) => {
  if (k === 'trampaint') Object.assign(q, SATIN);
  if (k === 'trampane') Object.assign(q, PANE);
  if (k === 'busglass') q.color.set(TINTED);
  return q;
};
