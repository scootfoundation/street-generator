// What a tram's sides are made of: satin paint and lightly tinted safety glass. Both sit in street dust all day,
// so they catch the light softly and do not mirror the platform as a showroom car would.
const SATIN = { clearcoat: 0.45, clearcoatRoughness: 0.28 };
const PANE = { roughness: 0.12, specularIntensity: 0.45 };

/** live materials, made from the ones cars use */
export function tramFinish(M) {
  Object.assign((M.trampaint = M.paint.clone()), SATIN);
  Object.assign((M.trampane = M.vpane.clone()), { roughness: PANE.roughness, envMapIntensity: 0.8, opacity: 0.5 });
}

/** the name of the car material a tram material is based on, for the finished picture */
export const tramBase = k => ({ trampaint: 'paint', trampane: 'vpane' })[k] || k;

/** path-tracer material q, already set up as its car version, toned down for a tram */
export const dull = (q, k) => (k === 'trampaint' ? Object.assign(q, SATIN) : k === 'trampane' ? Object.assign(q, PANE) : q);
