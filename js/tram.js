// The light rail vehicle and stop furniture, modelled in code. 33 m long, 2.65 m wide, low floor, in five articulated parts.
// Yellow, black and white livery, after the official visualisations. z runs along the vehicle, x across it. Its outside is in tram-body.js.
import * as T from 'three';
import { Bld } from './geoms.js';
import { wrap } from './textures.js';
import { TRAM, nextTrams } from './lightrail.js';
import { place } from './figures.js';
import { COL, DECK, HW, Sheets, artwork, faceAt, front, middle, side, wear } from './tram-body.js';
const b = () => new Bld(), BLACK = COL.black, YEL = COL.yellow, FL = .34;
const SEAT = '#24418c', SHELL = '#33393d', LIGHT = '#f2f4ea'; // LIGHT: the lamps in the ceiling, see glow.js

/** a pair of wheelsets in their frame, with brakes and a guard, as far as they show under the skirt */
function bogie(X, z) {
  for (const s of [-1, 1]) {
    for (const e of [-.9, .9]) { const at = (x, r, w, c) => X.add(new T.CylinderGeometry(r, r, w, 20), c, new T.Matrix4().makeRotationZ(Math.PI / 2).setPosition(s * x, .3, z + e)); at(.75, .3, .11, '#54585a'); at(.81, .2, .03, '#2a2d2f'); at(.84, .09, .08, '#6c7173') }
    X.box(s * .95, .36, z, .1, .16, 2.3, '#1f2224'); for (const e of [-.5, .5]) X.add(new T.CylinderGeometry(.085, .085, .2, 10), '#3a3f41', new T.Matrix4().makeTranslation(s * .95, .5, z + e)); X.box(s * .78, .1, z + 1.28, .12, .1, .05, '#2a2d2f');
  }
  X.box(0, .32, z, 1.3, .2, 2.3, '#17191b');
}
/** a box of roof equipment with its edges taken off, a lid line and louvres along both sides */
function gear(X, z, l, { w = .74, h = .36, y = DECK + .03, fans = 0, col = '#b3b8b8' } = {}) {
  const e = .035, O = [[-w, 0], [w, 0], [w, h - e], [w - e, h], [-w + e, h], [-w, h - e]].map(p => new T.Vector2(...p));
  X.add(new T.ExtrudeGeometry(new T.Shape(O), { depth: l - .04, bevelEnabled: true, bevelThickness: .02, bevelSize: .0, bevelSegments: 1 }), col, new T.Matrix4().makeTranslation(0, y, z - l / 2 + .02));
  for (const s of [-1, 1]) { X.box(s * (w + .002), y + h * .74, z, .008, .01, l - .06, '#4b5154'); for (let k = -l / 2 + .16; k < l / 2 - .12; k += .11) X.box(s * (w + .004), y + h * .38, z + k, .014, h * .4, .05, '#555c5f') }
  for (let k = 0; k < fans; k++) { const q = z + (k - (fans - 1) / 2) * (l / fans); X.add(new T.CylinderGeometry(.27, .29, .05, 22), '#3a4043', new T.Matrix4().makeTranslation(0, y + h + .025, q)); X.add(new T.CylinderGeometry(.06, .06, .06, 10), '#8b9294', new T.Matrix4().makeTranslation(0, y + h + .03, q)); for (let a = 0; a < 6; a++) X.box(0, y + h + .052, q, .52, .006, .012, '#8b9294', 0, a * Math.PI / 6) }
  for (const s of [-1, 1]) for (const k of [-.3, .3]) X.box(s * (w - .14), y + h + .006, z + k * l, .1, .014, .05, '#6b7275'); // lifting eyes
}
/** cables and a walkway along the roof */
const along = (X, z0, z1) => { for (const s of [-1, 1]) { X.tube([s * .79, DECK + .03, z0], [s * .79, DECK + .03, z1], .018, '#2a2e30', 6) } };

/** floor, ceiling, linings, seats in pairs facing along the tram, poles, straps and passengers between z0 and z1, leaving the doorways clear */
function inside(X, z0, z1, doors) {
  const l = z1 - z0, m = (z0 + z1) / 2, w = HW - .075;
  X.box(0, FL, m, w * 2, .04, l, '#4b5053'); X.box(0, 2.56, m, w * 2 - .1, .03, l, '#b9bdbc'); for (const s of [-1, 1]) { X.box(s * .5, 2.535, m, .1, .02, l * .94, LIGHT); X.box(s * (w - .2), 2.47, m, .15, .15, l, '#a5aaa9', 0, 0, s * .5) } // lights, and the duct above the windows
  const walls = (a, c) => { if (c - a < .2) return; for (const s of [-1, 1]) X.box(s * w, .74, (a + c) / 2, .03, .76, c - a, '#8f9596') }; let e = z0; for (const [d, h] of doors) { walls(e, d - h); e = d + h } walls(e, z1);
  for (let z = z0 + .5; z < z1 - .35; z += .86) {
    if (doors.some(([d, h]) => Math.abs(d - z) < h + .3)) continue;
    for (const s of [-1, 1]) {
      for (const q of [.53, .98]) { const x = s * q;
        X.box(x, FL + .42, z, .43, .05, .43, SHELL).box(x, FL + .465, z + .01, .39, .05, .4, SEAT).box(x, FL + .47, z + .2, .39, .045, .05, SEAT, .5); // the cushion, with a rounded front
        X.box(x, FL + .8, z - .235, .43, .74, .035, SHELL, -.12).box(x, FL + .74, z - .2, .37, .5, .045, SEAT, -.12).box(x, FL + 1.1, z - .24, .3, .14, .05, SEAT, -.12);
        place(X, x, FL, z - .04, 1, .4) }
      X.box(s * .755, FL + .2, z, .5, .05, .1, '#6f7678').box(s * 1.1, FL + .3, z, .25, .05, .12, '#6f7678'); // carried from the wall, so the floor is clear
      X.tube([s * .31, FL + 1.12, z - .29], [s * .31, 2.55, z - .29], .016, YEL, 7); X.tube([s * .31, FL + 1.16, z - .29], [s * .72, FL + 1.2, z - .3], .014, YEL, 6);
    }
  }
  for (const [d, h] of doors) { for (const s of [-1, 1]) for (const k of [-h - .06, h + .06]) { X.tube([s * .95, FL, d + k], [s * .95, 2.55, d + k], .017, YEL, 7); X.box(s * 1.08, FL + .78, d + k * 1.02, .24, .9, .018, '#5d6668') } X.tube([0, FL, d], [0, 2.55, d], .018, YEL, 7); for (const s of [-1, 1]) place(X, s * .3, FL + .02, d + s * .22, 0, .6, s * 1.4) }
  for (const s of [-1, 1]) { X.tube([s * .5, 2.08, z0 + .1], [s * .5, 2.08, z1 - .1], .014, YEL, 6); for (let z = z0 + .4; z < z1 - .2; z += .62) X.box(s * .5, 1.98, z, .012, .2, .03, '#20262a').box(s * .5, 1.87, z, .02, .025, .12, YEL) }
}
/** floor, lining and ceiling inside the bellows */
const neck = (X, a, c) => { const m = (a + c) / 2, l = Math.abs(c - a); X.box(0, FL, m, 2.2, .04, l, '#3c4144'); X.box(0, 2.56, m, 2, .03, l, '#8d9291'); for (const s of [-1, 1]) X.box(s * 1.1, 1.45, m, .02, 2.2, l, '#4a4f52') };
/** the sign in a side window that says where the tram goes */
const sides = (D, z) => { for (const s of [-1, 1]) D.add(new T.PlaneGeometry(.8, .15), '#fff', new T.Matrix4().makeRotationY(s * Math.PI / 2).setPosition(s * (HW - .062), 2.24, z)) };

function cab(rear) { // 8.2 long behind z 4.1, nose towards +z
  const back = -4.1, doors = [[1.3, .5]], F = new Sheets(), X = b(), S = b(), D = b(), D2 = b(); front(F, back, doors, -2.6, rear); artwork(F, TRAM.mods[0][1], back + .3, 4.2, [...doors, [.42, .24]]); // clear of the number too
  inside(S, back + .23, 1.95, doors); neck(S, back - .02, back + .23); bogie(X, -2.6); gear(X, -2.2, 2.7, { fans: 2 }); gear(X, .1, 1.3, { h: .3, w: .66, col: '#a4aaaa' }); along(X, back + .3, .9);
  for (const s of [-1, 1]) { X.tube([s * 1.05, 2.56, 2.5], [s * 1.36, 2.55, 2.55], .02, BLACK, 7); X.box(s * 1.385, 2.52, 2.56, .07, .1, .17, BLACK, 0, s * .15) } // cameras in place of mirrors
  for (const s of [-1, 1]) { const a = [s * .12, 1.15, faceAt(.12, 1.15) + .03], c = [s * -.5, 1.9, faceAt(.5, 1.9) + .03]; if (s > 0) { X.tube(a, c, .011, '#1b1e20', 6); X.tube([c[0], 1.5, faceAt(.5, 1.5) + .012], [c[0], 2.26, faceAt(.5, 2.26) + .012], .011, '#1b1e20', 6) } } // the wiper
  X.box(0, .22, 2.9, 1.3, .08, 1, '#17191b'); // under the nose
  S.box(0, FL, 2.4, 2.06, .04, .94, '#33393c').box(0, FL, 3.15, 1.5, .04, .6, '#33393c'); S.box(0, .86, 3.62, 1.7, .5, .34, '#23282b'); S.box(0, 1.1, 3.5, 1.6, .05, .5, '#1a1d1f', .22); for (const x of [-.45, 0, .45]) S.box(x, 1.2, 3.52, .32, .2, .03, '#14181a', -.5).box(x, 1.204, 3.503, .28, .16, .004, '#7fb7d6', -.5); S.box(0, 2.48, 2.4, 1.56, .03, .9, '#70777a'); // desk and screens
  for (const s of [-1, 1]) S.box(s * .8, 1.42, 2.2, .76, 2.16, .04, '#2b3134'); S.box(0, 2.3, 2.2, .86, .4, .04, '#2b3134'); S.box(0, .84, 2.62, .5, .1, .46, '#22272f').box(0, 1.22, 2.38, .48, .7, .09, '#22272f', -.1).box(0, 1.62, 2.34, .28, .18, .08, '#22272f', -.1); if (!rear) place(S, 0, -.06, 2.62, 2); // wall behind the driver, with its doorway, and the seat
  D.add(new T.PlaneGeometry(1.06, .2), '#fff', new T.Matrix4().makeRotationX(-Math.atan2(nosed(2.48) - nosed(2.69), .21)).setPosition(0, 2.585, faceAt(0, 2.585) - .085)); S.box(0, 2.585, faceAt(0, 2.585) - .125, 1.3, .22, .05, '#0a0b0b', -.5); sides(D, -.2); for (const s of [-1, 1]) D2.add(new T.PlaneGeometry(.3, .15), '#fff', new T.Matrix4().makeRotationY(s * Math.PI / 2).setPosition(s * (side(.72) + .004), .72, .42)); // the sign, in its box behind the windscreen
  return [...F.parts({ gloss: X, plain: S }), { g: D.geo(), m: 'tramdest' }, { g: D2.geo(), m: 'tramnumber' }];
}
const nosed = y => faceAt(0, y);
function mid(len, doors, { wheels, grille, over, from } = {}) {
  const h = len / 2, F = new Sheets(), X = b(), S = b(); middle(F, len, doors, { wheels, grille }); artwork(F, from, .27 - h, h - .27, [...doors, ...(grille || []).map(([a, c]) => [(a + c) / 2, (c - a) / 2])]); inside(S, -h + .23, h - .23, doors); for (const e of [-1, 1]) neck(S, e * (h - .23), e * (h + .02)); if (wheels !== undefined) bogie(X, wheels); along(X, -h + .3, h - .3); over(X);
  return F.parts({ gloss: X, plain: S });
}
/** the arm that reaches the wire, on its insulators */
const panto = X => {
  const y = DECK + .06, m = '#4d5356', r = '#8a3b2a'; for (const x of [-.55, .55]) for (const z of [-.5, 1.1]) for (let k = 0; k < 3; k++) X.add(new T.CylinderGeometry(.045, .055, .05, 10), r, new T.Matrix4().makeTranslation(x, y + .03 + k * .055, z));
  for (const x of [-.55, .55]) X.box(x, y + .21, .3, .07, .06, 1.8, m); for (const z of [-.55, 1.15]) X.box(0, y + .21, z, 1.17, .06, .07, m); X.box(0, y + .25, -.35, .5, .14, .3, m);
  for (const s of [-1, 1]) { X.tube([s * .42, y + .26, -.4], [s * .2, y + 1.3, 1.1], .03, m, 8); X.tube([s * .2, y + 1.3, 1.1], [s * .5, 5.5, .2], .02, m, 8) } X.tube([-.22, y + 1.3, 1.1], [.22, y + 1.3, 1.1], .03, m, 8); X.tube([0, y + .3, .1], [0, y + 1.22, 1.16], .014, m, 6);
  for (const z of [.06, .34]) { X.box(0, 5.55, z, 1.1, .035, .05, '#2b2f31'); for (const s of [-1, 1]) X.tube([s * .55, 5.55, z], [s * .8, 5.44, z], .017, '#2b2f31', 6) } for (const s of [-1, 1]) X.box(s * .5, 5.51, .2, .03, .03, .34, m);
};

function shelter() { // 8 m long, open to both platform edges
  const X = b(), G = b(), m = '#3b4144', c = '#a87a4a'; for (const z of [-3, 3]) { X.tube([0, 0, z], [0, 2.75, z], .075, m, 8); for (const s of [-1, 1]) X.tube([0, 2.2, z], [s * .95, 2.82, z], .035, m, 5) } X.box(0, 2.9, 0, 2.5, .1, 8, '#4a5255'); X.box(0, 2.83, 0, 2.2, .03, 7.7, c); X.box(0, 2.99, 0, 1.5, .06, 7, '#1f2e44'); for (let z = -3.2; z < 3.4; z += .8) X.box(0, 3.03, z, 1.5, .02, .03, '#8f9aa6');
  for (const z of [-1.5, 1.5]) { X.box(0, .46, z, .5, .06, 2, c); for (const e of [-.8, .8]) X.box(0, .22, z + e, .36, .44, .06, m) } G.box(0, 1.35, 0, .03, 1.9, 5.6, '#fff'); return [{ g: X.geo(), m: 'plain' }, { g: G.geo(), m: 'clear' }];
}
function stopsign() { const X = b(), D = b(); X.tube([0, 0, 0], [0, 2.43, 0], .05, '#3b4144', 8); X.box(0, 2.72, 0, 1, .62, .07, '#14181b'); for (const s of [-1, 1]) D.add(new T.PlaneGeometry(.92, .54), '#fff', new T.Matrix4().makeRotationY(s > 0 ? 0 : Math.PI).setPosition(0, 2.72, s * .038)); return [{ g: X.geo(), m: 'plain' }, { g: D.geo(), m: 'tramtime' }] }
const ticket = () => [{ g: b().box(0, .8, 0, .42, 1.6, .3, '#1f2e44').box(0, 1.25, .155, .3, .3, .01, '#7fb7d6').box(0, 1.25, -.155, .3, .3, .01, '#7fb7d6').geo(), m: 'plain' }];

/** the push button for people leaving the stop: a short post, the button facing those who walk towards the crossing */
const stopButton = () => { const B = b(); B.tube([0, 0, 0], [0, 1.16, 0], .038, '#e3b21c', 12); B.box(0, .012, 0, .17, .024, .17, '#4a4f51'); B.add(new T.CylinderGeometry(.044, .044, .03, 12), '#2a2d2f', new T.Matrix4().makeTranslation(0, 1.17, 0)); B.box(0, 1.02, -.06, .11, .24, .07, '#1b1d1f'); const disc = (r, c, y, z) => B.add(new T.CylinderGeometry(r, r, .012, 18).rotateX(Math.PI / 2), c, new T.Matrix4().makeTranslation(0, y, z)); disc(.04, '#e9ebea', 1.07, -.098); disc(.028, '#b9bec0', .97, -.098); return [{ g: B.geo(), m: 'plain' }] };

/** the parts of the vehicle, in one of the liveries in tram-body.js */
function vehicle(livery) {
  wear(livery);
  const tramCab = cab(), tramEnd = cab(true), tramMid = mid(5.2, [[0, .68]], { from: TRAM.mods[1][1], grille: [[-1.7, -.6], [.6, 1.7]], over: x => { gear(x, -1.1, 2, { fans: 1 }); gear(x, 1.15, 1.9, { h: .3, w: .68, col: '#a4aaaa' }) } }), tramBog = mid(5.8, [], { from: 0, wheels: 0, over: x => { gear(x, -1.9, 1.3); gear(x, 2.05, .9, { h: .26, w: .7 }); panto(x) } });
  wear();
  return { tramCab, tramEnd, tramMid, tramBog };
}

export function railProps(P) {
  P.stopbutton = stopButton();
  Object.assign(P, vehicle()); P.tramshelter = shelter(); P.tramsign = stopsign(); P.tramtkt = ticket();
  const g = new T.CylinderGeometry(.5, .5, 1, 6).rotateX(Math.PI / 2).translate(0, 0, .5); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); P.rod = [{ g, m: 'tint' }];
}
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); return wrap(c) };
export function railMats({ M, std, G, t }) {
  const text = (k, w, h, l) => { const m = canvas(w, h, c => { c.fillStyle = '#0b0a08'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffb640'; c.textBaseline = 'middle'; for (const [s, x, y, z, al] of l) { c.font = `700 ${z}px Overpass, Arial, sans-serif`; c.textAlign = al || 'center'; c.fillText(s, x, y) } }); const old = M[k]; if (old) { old.map?.dispose(); old.map = old.emissiveMap = m; old.needsUpdate = true } else M[k] = std({ map: m, emissive: '#fff', emissiveMap: m, emissiveIntensity: .9, roughness: .4 }) };
  const fits = (s, z, w) => Math.min(z, w / Math.max(1, s.length) / .6); let shown = '', to = [], told = ''; // where trams are going: on the vehicles and the stop signs
  const signs = (a, b) => { if (shown === a + '|' + b) return; shown = a + '|' + b; to = [a, b]; told = ''; text('tramdest', 512, 120, [[a.toUpperCase(), 256, 66, fits(a, 100, 490)]]); text('tramdest2', 512, 120, [[b.toUpperCase(), 256, 66, fits(b, 80, 490)]]); times('4 min', '4 min') };
  const times = (...w) => { if (told === w.join()) return; told = w.join(); text('tramtime', 460, 270, w.flatMap((v, i) => [[to[i], 24, 70 + i * 120, fits(to[i], 62, 260), 'left'], [v, 436, 70 + i * 120, 62, 'right']])) }; // when the next one leaves, each way
  M.tramnumber = std({ map: canvas(128, 64, c => { c.clearRect(0, 0, 128, 64); c.fillStyle = '#23292c'; c.font = '600 54px Overpass, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('201', 64, 35) }), alphaTest: .5, roughness: .5 }); // the vehicle's number, beside the doors
  signs('City', 'Mt Roskill'); Object.assign(M.tramdest.userData, { signs, times });
  const off = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }; G('groove', t.paintbase, '#3a3937', .9, off); M.rail = std({ color: '#aab0b3', roughness: .28, metalness: .85, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); 
}
/** instances for every part of every tram; each part follows the curve of the track by itself */
export function tramBuild(view) { const livery = view.S.st?.livery, props = livery ? (view.liveries ||= {})[livery] ||= vehicle(livery) : view.props; { const g = view.S.geo, p = (g?.place || '').split(', ').filter(s => s && s.length < 19); view.M.tramdest.userData.signs(...(g ? [p.at(-1) || 'City', p.length > 1 ? p[0] : 'City'] : ['City', 'Mt Roskill'])) }
  view.trams = []; for (const dir of [-1, 1]) { const l = view.sim.veh.filter(v => v.k === 'tram' && v.d === dir); if (l.length) view.trams.push({ l, im: TRAM.mods.map(([k, z, d]) => ({ z, d, P: props[k], at: [], q: props[k].map(p => view.mkInst(p.g, view.M[p.m === 'tramdest' && dir < 0 ? 'tramdest2' : p.m], l.length)) })) }) } }
export function tramPlace(view, set) { if (view.trams?.length && !view.rendering) { const c = view.cam.position; view.M.tramdest.userData.times(...nextTrams(view.sim, view.S.path.nearest(c.x, c.z).s)) } for (const V of view.trams || []) for (const { z, d, q, at } of V.im) { V.l.forEach((v, i) => { const s = v.s + z * v.d, x = e => { const l = view.sim.lane(v, e); return l ? (l.x0 + l.x1) / 2 : v.x }, a = view.S.path.pos(s - 2, x(s - 2)), b = view.S.path.pos(s + 2, x(s + 2)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, g = v.d * d / l; at[i] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (b[0] - a[0]) * g, (b[1] - a[1]) * g]; set(q, i, (a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, (b[0] - a[0]) * g, (b[1] - a[1]) * g, v.off ? 0 : 1) }); for (const m of q) m.instanceMatrix.needsUpdate = true } }
