// What the traffic lights show. The poles and heads in ironwork.js and auckland-props.js carry dark lenses; the lit ones are
// separate shapes, one set for each phase, and the view shows the set that matches sim.phase(). So lights, traffic and people always agree.
import * as T from 'three';
import { Bld } from './geoms.js';
/** main: the drawn street may go. side: the side street may go, and people may cross the drawn street. */
export const PHASES = ['main', 'mainAmber', 'side', 'sideAmber'];
// these colours are the ones glow.js knows as lamps
export const RED = '#ff3a2c';
const AMBER = '#ffb52e', GREEN = '#27d98a', WHITE = '#f4f4f0';
export const DIM = ['#4a1512', '#4d3a0a', '#0f3b27'];
const at = (turn, x, y, z) => new T.Matrix4().makeRotationY(turn).setPosition(x, y, z), put = (B, m, g, c, x, y, z) => B.add(g, c, m.clone().multiply(new T.Matrix4().makeTranslation(x, y, z)));
function figure(B, m, x, y, z, c, go, k = 1) { const bx = (w, h, px, py) => put(B, m, new T.BoxGeometry(w * k, h * k, .01), c, x + px * k, y + py * k, z); put(B, m, new T.CylinderGeometry(.02 * k, .02 * k, .01, 12).rotateX(Math.PI / 2), c, x, y + .078 * k, z); bx(.045, .07, 0, .015); for (const s of [-1, 1]) { const g = new T.BoxGeometry(.02 * k, .085 * k, .01).rotateZ(go ? s * .42 : 0); put(B, m, g, c, x + s * (go ? .02 : .012) * k, y - .055 * k, z); const a = new T.BoxGeometry(.014 * k, .065 * k, .01).rotateZ(go ? s * .6 : s * .12); put(B, m, a, c, x + s * (go ? .037 : .033) * k, y + .018 * k, z) } }
function hand(B, m, x, y, z, c) { put(B, m, new T.BoxGeometry(.1, .09, .01), c, x, y - .03, z); for (let i = 0; i < 4; i++) put(B, m, new T.BoxGeometry(.02, .09, .01), c, x - .038 + i * .0255, y + .055, z); put(B, m, new T.BoxGeometry(.02, .07, .01).rotateZ(-.6), c, x + .07, y - .01, z) }
/** the lit lenses of one kind of pole, for each phase. heads: { x, y, z, turn, side }, lens(k): where lens k sits on a head and its shape; people: { x, y, z, turn, side, us }.
 *  always: shapes lit in every phase, such as a red turn arrow: { x, y, z, turn, g, c, at } */
export function lit(heads, lens, people, always = []) {
  return PHASES.map(ph => { const B = new Bld(), show = side => ph === (side ? 'side' : 'main') ? 2 : ph === (side ? 'sideAmber' : 'mainAmber') ? 1 : 0;
    for (const h of heads) { const k = show(h.side), [g, x, y, z] = lens(k, h); put(B, at(h.turn, h.x, h.y, h.z), g, [RED, AMBER, GREEN][k], x, y, z) }
    for (const a of always) put(B, at(a.turn, a.x, a.y, a.z), a.g, a.c, ...a.at);
    for (const p of people) { const go = show(p.side) === 2, m = at(p.turn, p.x, p.y, p.z); p.us ? go ? figure(B, m, 0, 0, 0, WHITE, 1, 1.25) : hand(B, m, 0, 0, 0, AMBER) : figure(B, m, 0, go ? -.115 : .115, 0, go ? GREEN : RED, go, .95) } // people cross the drawn street while the side street runs, and the other way round
    return [{ g: B.geo(), m: 'plain' }] });
}
