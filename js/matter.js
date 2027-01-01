// What walls are made of. One entry per material: its picture, its real size, and how it weathers. Every street asks here
// (`brick({...})` gives a material name and a colour), and both the live view (materials.js) and path-traced pictures
// (surfaces.js) are built from the same entry, so an improvement here shows up everywhere. No renderer in here.

/** how worn a surface is: 1 is an ordinary city wall */
export const AGES = { fresh: .45, worn: 1, old: 1.5 };
// scan: picture of the surface. size: metres across the picture. gain: brightness that makes the picture average to the building's own colour.
// joint: 1 keeps pale mortar neutral on a red wall, where the scan alone turns it purple. relief: depth of the joints. rough: 0 mirror, 1 chalk; the joints are rougher than the faces.
const KINDS = {
  brick: { scan: 'brick', size: 2.25, gain: 2.75, relief: 1, rough: .92 },      // brown, even, flush joints
  brick_r: { scan: 'brick_r', size: 1.5, gain: 2.75, relief: 1, rough: .92, joint: 1 }, // pressed red face brick, pale joints
  brick_w: { scan: 'brick_w', size: 2.15, gain: 2.75, relief: 1, rough: .92 },  // thick smeared joints, traces of whitewash
  brick_painted: { scan: 'brick', size: 2.25, gain: 1, relief: .6, rough: .78, paint: 1 }, // the same wall under paint, chipped where it is worn
};
/** every material by name: `brick_r` is the worn one, `brick_r_old` and `brick_r_fresh` its neighbours */
export const MATTER = {};
for (const k in KINDS) for (const a in AGES) MATTER[k + (a === 'worn' ? '' : '_' + a)] = { ...KINDS[k], age: AGES[a] };

/**
 * A building's brick. r: random numbers. tone: its colour before weathering (linear). scan: which brick, or any. paint: a colour
 * if it has been painted over. Old brick is greyer, as soot and lichen settle on it. Returns { m, c }: material name and colour.
 */
export function brick({ r, tone, scan, paint, age = 'worn', light = 1 }) {
  const k = paint ? 'brick_painted' : scan || ['brick', 'brick_r', 'brick_w'][Math.min(2, r() * 3 | 0)], c = paint || tone, grey = c[0] * .3 + c[1] * .5 + c[2] * .2, g = .2 * AGES[age];
  return { m: k + (age === 'worn' ? '' : '_' + age), c: c.map(v => (v * (1 - g) + grey * g) * light) };
}
/** random numbers that depend only on where a building stands, so choosing its surface leaves the rest of the street alone */
export const seeded = (x, z) => { let s = (Math.round(x * 10) * 73856093 ^ Math.round(z * 10) * 19349663) >>> 0 || 1; return () => { s = Math.imul(s ^ s >>> 15, s | 1); s ^= s + Math.imul(s ^ s >>> 7, s | 61); return ((s ^ s >>> 14) >>> 0) / 4294967296 } };

/* ---- weathering: written once, used as it is for path-traced pictures and turned into a shader for the live view ---- */
const mix = (a, b, t) => a + (b - a) * t, smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) };
// u: metres along the wall. y: height. h: height above the ground beside it. Only arithmetic, mix, smoothstep and noise in these, so they can be translated.
const PARTS = {
  blotch: (u, y, h, noise) => noise(u * .5, y * .17),                       // broad unevenness
  streak: (u, y, h, noise) => smoothstep(.48, .74, noise(u * 2.6, y * .11 + 7.)), // rain marks running down
  splash: (u, y, h, noise) => 1. - smoothstep(.1, 2.6, h + noise(u * .5, y * .17) * 2.), // dirt thrown up from the footway
};
const TONE = (blotch, streak, splash, age) => mix(1., (.78 + .4 * blotch) * (1. - .32 * streak) * (1. - .3 * splash), age);
const WARM = (blotch, streak, splash, age) => (splash * .075 + streak * .05) * age;
/** brightness and warmth of a weathered wall */
export function weather(u, y, h, age, noise) { const p = Object.values(PARTS).map(f => f(u, y, h, noise)); return [Math.max(.2, TONE(...p, age)), WARM(...p, age)] }
const body = f => String(f).replace(/^[^=]*=>\s*/, '').replace(/(?<![\w.])(\d+)(?![\w.])/g, '$1.');
/** the same as shader code; needs float noise(float, float) */
export const weatherGLSL = `vec2 weather(float u,float y,float h,float age){${Object.entries(PARTS).map(([k, f]) => `float ${k}=${body(f)};`).join('')}return vec2(max(.2,${body(TONE)}),${body(WARM)});}`;
