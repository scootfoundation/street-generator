// How wide a suburban street is. Its houses stand back behind front yards, so the street is the land the council owns between the
// front fences, not the gap from wall to wall. The map does not draw that line; New Zealand's is usually one chain, 20.1 m.
import { inside } from './geom.js';

const CHAIN = 10.06, // half of 20.12 m
  LANE = 7, // half the width of a lane or a shared street
  YARD = 0.9; // at least this much between a fence and the house

/** is it houses along here? walls: buildings with their corners measured from the street (q) and their area (A) */
export function housesAlong(walls, lots, onStreet, deep) {
  const front = walls.filter(b => b.A > 45 && b.q.some(q => onStreet(q.s) && Math.abs(q.x) < deep)),
    plain = front.filter(
      b =>
        b.A < 420 &&
        !b.t.shop &&
        !/^(retail|commercial|supermarket|industrial|warehouse|office|school|church)$/.test(b.t.building) &&
        !lots.some(l => l.use && inside(l.p, ...b.r[0])),
    );
  return front.length > 2 && plain.length > front.length * 0.7;
}

/** is it factories and yards along here? Their street is one chain too, or a little more */
export function worksAlong(walls, lots, onStreet, deep) {
  const front = walls.filter(b => b.A > 90 && b.q.some(q => onStreet(q.s) && Math.abs(q.x) < deep)),
    yards = front.filter(b => /^(industrial|warehouse|factory)$/.test(b.t.building) || lots.some(l => l.use === 'industrial' && inside(l.p, ...b.r[0])));
  return front.length > 1 && yards.length > front.length * 0.55;
}

/**
 * from the middle of the road to the front fences on one side.
 * wall: how far the houses stand, or null. kerb: how far the kerb is. quiet: a lane or shared street
 */
export function toFence(wall, kerb, quiet) {
  const land = Math.max(quiet ? LANE : CHAIN, kerb + (quiet ? 1.6 : 3));
  return Math.max(kerb + 1.5, wall === null ? land : Math.min(land, wall - YARD));
}

/** the strips from fence to kerb: a footpath by the fence and grass to the kerb, or paving alone where there is no room */
export function verge(w) {
  const path = Math.min(1.5, w);
  return w - path < 0.9 ? [{ t: 'foot', w, d: 1 }] : [{ t: 'foot', w: path, d: 1 }, { t: 'berm', w: w - path, d: 1 }];
}
