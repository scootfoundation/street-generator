// What the sides of a tram, and of Auckland's buses, are made of: paint under a clear coat that mirrors the sky, as on the cars and buses, because
// without it the yellow looks like moulded plastic; and lightly tinted safety glass that sits in street dust all day and catches the light softly.
export const COAT = { clearcoat: 1, clearcoatRoughness: 0.05 };
const PANE = { roughness: 0.05, specularIntensity: 0.9 };
// After dark the cabin is lit and shows through, even along the side, where clean glass would mirror the shops.
const LIT = { specularIntensity: 0.35 };
// The side windows of Auckland's buses are tinted nearly black: by day they mirror the street and hide most of what is inside.
const TINTED = '#4d5558';

// The windscreen: between the two, so it mirrors the sky but the driver can still be seen.
const SCREEN = '#949699'; // neutral, or a pale blue shirt behind it turns teal

/** live materials, made from the ones cars use */
export function tramFinish(M) {
  Object.assign((M.trampaint = M.paint.clone()), COAT);
  Object.assign((M.trampane = M.vpane.clone()), { roughness: PANE.roughness, envMapIntensity: 0.8, opacity: 0.5 });
  Object.assign((M.tramscreen = M.vpane.clone()), { roughness: 0.03, opacity: 0.62 }).color.set('#27302f');
  Object.assign((M.busglass = M.vpane.clone()), { opacity: 0.8 }).color.set('#0b0f12');
}

/** the name of the car material a tram or bus material is based on, for the finished picture */
export const tramBase = k => ({ trampaint: 'paint', trampane: 'vpane', tramscreen: 'vpane', busglass: 'vpane' })[k] || k;

/** path-tracer material q, already set up as its car version, toned down for a tram or tinted for a bus */
export const dull = (q, k, dark) => {
  if (k === 'trampaint') Object.assign(q, COAT);
  if (k === 'trampane') Object.assign(q, PANE, dark && LIT).color.set(dark ? '#dde2df' : '#b9c6c1');
  if (k === 'tramscreen') q.color.set(SCREEN);
  if (k === 'busglass') q.color.set(TINTED);
  return q;
};
