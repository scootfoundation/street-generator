// What walls are made of. One entry per material: its picture, its real size, and how it weathers. Every street asks here
// (`brick({...})` gives a material name and a colour), and both the live view (materials.js) and path-traced pictures
// (surfaces.js) are built from the same entry, so an improvement here shows up everywhere. No renderer in here.

/** how much wear the whole street shows: 0 is new, 1 is a lived-in city. Walls, worn paint, road patches and cracks all follow it */
export const WEAR = 1;
/**
 * how dirty it is: 0 is scrubbed, 1 is neglected. Separate from WEAR on purpose: uneven slabs, repairs and worn corners make a street look lived in, while silt,
 * soot and stains make it look uncared for. Keep this low. What a proposal builds new is cleaner still (see `built` in generate.js).
 */
export const DIRT = .3;
/** how worn a surface is: 1 is an ordinary city wall */
export const AGES = { fresh: .45, worn: 1, old: 1.5 };
// scan: picture of the surface. size: metres across the picture. gain: brightness that makes the picture average to the building's own colour.
// vary: how far each brick's own tone is pushed from the average (1 is the scan as it is). joint: 1 keeps pale mortar neutral on a red wall, where the scan alone turns it purple. relief: how much of the real depth to show. deep: metres from joint to face in a scan (tools/bake-relief.py prints it). rough: 0 mirror, 1 chalk; the joints are rougher than the faces.
const KINDS = {
  brick: { scan: 'brick', vary: 2.1, size: 2.25, gain: 2.75, relief: 1, deep: .0088, rough: .92 },      // brown, even, flush joints
  brick_r: { scan: 'brick_r', vary: 1.9, size: 1.5, gain: 2.75, relief: 1, deep: .01, rough: .92, joint: 1 }, // pressed red face brick, pale joints
  brick_w: { scan: 'brick_w', vary: 2, size: 2.15, gain: 2.75, relief: 1, deep: .0102, rough: .92 },  // thick smeared joints, traces of whitewash
  brick_painted: { scan: 'brick_w', size: 2.15, gain: 1, relief: 1.2, deep: .0102, rough: .78, paint: 1 }, // the same wall under paint, chipped where it is worn
  // drawn in skins.js. wear: how strongly weathering shows, as paint is renewed more often than brick
  plaster: { draw: 'plaster', size: 4.8, gain: 1, relief: .8, rough: 1, wear: .8 },
  stone: { draw: 'plaster', size: 3.4, gain: 1, relief: .8, rough: 1, wear: .9 },
  trim: { draw: 'trim', size: 2.4, gain: 1, relief: .8, rough: 1, wear: .8 },
  precast: { draw: 'precast', size: 4.8, gain: 1, relief: .8, rough: 1, wear: 1.1 },  // concrete panels, 4.8 m wide
  tiltslab: { draw: 'tiltslab', size: 6, gain: 1, relief: .8, rough: 1, wear: .35 }, // painted concrete panels, 6 m wide, as on big stores and factories
  tray: { draw: 'tray', size: 3, gain: 1, relief: 1, rough: 1, wear: .35 },          // painted metal wall sheet with square ribs 200 mm apart, running up the picture
  weather: { draw: 'boards', size: 2.6, gain: 1, relief: 1, rough: 1, wear: .7 },      // painted weatherboards, 162 mm apart
  tile: { draw: 'tiles', size: .9, gain: 1, relief: 1, rough: 1, wear: .35 },          // glazed tiles, 150 by 75 mm, as on old shopfronts
  lining: { draw: 'lining', size: 1.2, gain: 1, relief: 1, rough: 1, wear: .25 },      // painted boards with grooves between, 100 mm wide, under verandahs and eaves
  // lies: 1 is for surfaces that rain falls on: they weather in patches, not in streaks
  iron: { draw: 'iron', size: 3.04, gain: 1, relief: 1, rough: 1, lies: 1 },           // corrugated iron on a flat surface, ribs 76 mm apart, running up the picture
  sheet: { draw: 'sheet', size: 3.04, gain: 1, relief: 1, rough: 1, lies: 1 },         // the same metal where the ribs are real (corrugated() in solids.js)
  pantile: { draw: 'pantile', size: 3.3, gain: 1, relief: 1, rough: 1, lies: 1 },     // concrete, clay or pressed steel roof tiles, 330 mm courses
  // ground. tint: multiplies the picture
  asphalt: { draw: 'asphalt', size: 8, relief: .8, rough: 1, lies: 1 },
  repair: { draw: 'asphalt', size: 8, relief: .8, rough: 1, lies: 1, over: 1 },  // patches; coloured darker when new, lighter when old
  footseal: { draw: 'seal', size: 4, relief: .6, rough: 1, lies: 1 }, // asphalt footpaths: finer than the road and paler, as nothing heavy rolls it
  // coat: paint or a coloured surface laid over the asphalt, as it looks (sRGB). gone: how much has worn through, 0 to 1; white_old is for where wheels cross
  bike: { draw: 'coated', size: 8, coat: [99, 124, 93], gone: .26, relief: .8, rough: 1, lies: 1 }, bus: { draw: 'coated', size: 8, coat: [126, 60, 55], gone: .1, relief: .8, rough: 1, lies: 1 },
  white: { draw: 'coated', size: 8, coat: [216, 215, 208], gone: .11, line: 1, relief: .8, rough: 1, lies: 1, over: 2 }, yellow: { draw: 'coated', size: 8, coat: [208, 158, 64], gone: .11, line: 1, relief: .8, rough: 1, lies: 1, over: 2 },
  turf: { draw: 'turf', size: 3, relief: .9, rough: 1, lies: 1 }, // mown grass that is walked and parked on: uneven, with clover and dry patches
  drive: { draw: 'precast', size: 4.8, tint: [.6, .59, .56], relief: .5, rough: 1, lies: 1, over: 1 }, // concrete of a driveway
  flags: { scan: 'flags', size: 6, relief: .7, rough: .95, lies: 1 }, slab: { scan: 'flags', size: 6, relief: .7, rough: .95, lies: 1, over: 1 }, // slab: single ones laid over, see footway.js
  pavers: { scan: 'pavers', size: 2.4, relief: .8, rough: .95, lies: 1 }, plaza: { scan: 'plaza', size: 2.4, relief: .8, rough: .95, lies: 1 },
  // sawn stone laid in courses. stone: metres along and across one. coat: its colour. spread: how much one stone differs from the next
  bluestone: { draw: 'sawn', size: 4.8, stone: [0.6, 0.3], coat: [112, 114, 116], spread: .08, relief: .7, rough: 1, lies: 1 }, // basalt, on central Auckland's footpaths
  granite: { draw: 'sawn', size: 4.8, stone: [0.3, 0.15], coat: [146, 145, 142], spread: .3, relief: .7, rough: 1, lies: 1 }, // mixed greys, where people and cars share a street
  tactile: { draw: 'domes', size: .6, coat: [176, 74, 70], relief: 1, rough: 1, lies: 1, over: 2 }, tactileY: { draw: 'domes', size: .6, coat: [214, 172, 70], relief: 1, rough: 1, lies: 1, over: 2 }, // raised domes at a crossing, 60 mm apart
  track: { draw: 'setts', size: 3.6, relief: .9, rough: 1, lies: 1 }, // stone setts, as laid between tram rails: 225 by 112 mm
  kerb: { scan: 'kerb', size: 3, relief: .5, rough: .92, lies: 1 }, conc: { scan: 'conc', size: 4, tint: [.716, .701, .658], relief: .4, rough: .95, lies: 1 }, roof: { scan: 'roof', size: 8, relief: .4, rough: .95, lies: 1 },
};
/** every material by name: `brick_r` is the worn one, `brick_r_old` and `brick_r_fresh` its neighbours */
export const MATTER = {};
for (const k in KINDS) for (const a in AGES) MATTER[k + (a === 'worn' ? '' : '_' + a)] = { ...KINDS[k], age: AGES[a] * (KINDS[k].wear || 1) * WEAR };

/**
 * A building's brick. r: random numbers. tone: its colour before weathering (linear). scan: which brick, or any. paint: a colour
 * if it has been painted over. Old brick is greyer, as soot and lichen settle on it. Returns { m, c }: material name and colour.
 */
export function brick({ r, tone, scan, paint, age = 'worn', light = 1 }) {
  const k = paint ? 'brick_painted' : scan || ['brick', 'brick_r', 'brick_w'][Math.min(2, r() * 3 | 0)], c = paint || tone, grey = c[0] * .3 + c[1] * .5 + c[2] * .2, g = .2 * AGES[age];
  return { m: k + (age === 'worn' ? '' : '_' + age), c: c.map(v => (v * (1 - g) + grey * g) * light) };
}
/** paint as it ends up outdoors: even fresh white reflects under 0.75 of the light, and strong colours fade */
export function paint(c, age = 'worn') { const top = Math.max(...c), k = top > .74 ? .74 / top : 1, f = .1 * AGES[age], g = (c[0] * .3 + c[1] * .5 + c[2] * .2) * k; return c.map(v => v * k * (1 - f) + (g * .8 + .05) * f) }
/**
 * Rain marks: a wall under ledges (from a to b along it) is darkest just below each one and worst at the two ends. put(u0, v0, u1, v1, colours)
 * lays one piece with a colour at each corner, anticlockwise from bottom left.
 */
export function under(put, u0, v0, u1, v1, ledges, c, k = .32) {
  const cut = [[u0, 1], [u1, 1]], d = Math.min(v1 - v0, 1.3), v = v1 - d, s = m => c.map((q, i) => q * (1 - (1 - m) * (1 + i * .08))); for (const [a, b] of ledges) cut.push([a - .1, 1], [a + .03, 1 - k], [a + .2, 1 - k * .45], [b - .2, 1 - k * .45], [b - .03, 1 - k], [b + .1, 1]);
  const q = cut.filter(p => p[0] >= u0 && p[0] <= u1).sort((a, b) => a[0] - b[0]); if (v > v0 + .01) put(u0, v0, u1, v, [c, c, c, c]); for (let i = 1; i < q.length; i++) if (q[i][0] - q[i - 1][0] > .004) put(q[i - 1][0], v, q[i][0], v1, [c, c, s(q[i][1]), s(q[i - 1][1])]);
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
  foot: (u, y, h, noise) => 1. - smoothstep(.02, .55, h - noise(u * 3.1, 3.) * .35), // the dark band where wall meets pavement
};
const TONE = (blotch, streak, splash, foot, age) => mix(1., (.8 + .36 * blotch) * (1. - .2 * streak) * (1. - .12 * splash) * (1. - .14 * foot), age);
const WARM = (blotch, streak, splash, foot, age) => (splash * .03 + streak * .025) * age;
/** brightness and warmth of a weathered wall */
export function weather(u, y, h, age, noise) {
  // high up there is no dirt from below, whatever the noise says, and noise takes long
  const blotch = PARTS.blotch(u, y, h, noise), streak = PARTS.streak(u, y, h, noise);
  const splash = PARTS.splash(u, y, h, h > 2.6 ? none : noise), foot = PARTS.foot(u, y, h, h > 1 ? none : noise);
  return [Math.max(.2, TONE(blotch, streak, splash, foot, age)), WARM(blotch, streak, splash, foot, age)];
}
const none = () => 0;
const body = f => String(f).replace(/^[^=]*=>\s*/, '').replace(/(?<![\w.])(\d+)(?![\w.])/g, '$1.');
// ground: x and z in metres
const LAND = { wide: (x, z, noise) => noise(x * .11, z * .11), mid: (x, z, noise) => noise(x * .9 + 5., z * .9), spot: (x, z, noise) => smoothstep(.6, .78, noise(x * 3.1, z * 3.1 + 9.)) };
const LANDTONE = (wide, mid, spot) => (.79 + .38 * wide) * (.9 + .18 * mid) * (1. - .09 * spot), LANDWARM = (wide, mid, spot) => (wide - .47) * .06;
/** brightness and warmth of ground or a roof, in patches */
export function groundWeather(x, z, noise) {
  const wide = LAND.wide(x, z, noise), mid = LAND.mid(x, z, noise), spot = LAND.spot(x, z, noise);
  return [LANDTONE(wide, mid, spot), LANDWARM(wide, mid, spot)];
}
/** the same as shader code; needs float noise(float, float) */
export const weatherGLSL = `vec2 weather(float u,float y,float h,float age){${Object.entries(PARTS).map(([k, f]) => `float ${k}=${body(f)};`).join('')}return vec2(max(.2,${body(TONE)}),${body(WARM)});}
vec2 groundWeather(float x,float z){${Object.entries(LAND).map(([k, f]) => `float ${k}=${body(f)};`).join('')}return vec2(${body(LANDTONE)},${body(LANDWARM)});}`;
