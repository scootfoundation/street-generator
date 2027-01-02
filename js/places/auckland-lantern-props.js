// The red paper lantern hung under a verandah. In metres, hanging from y = 0.
import * as T from 'three';
import { Bld } from '../geoms.js';

const PAPER = '#d3261c'; // the red that js/glow.js lights after dark
const RIB = '#8f1711'; // a dark wire under the paper, which stays unlit
const GOLD = '#d8a73a';
const RIBS = 12;
const WIDE = 0.24; // how much of the paper the wires take up

/** Ribs close up towards the edge of a round lantern, which darkens it there: that is what tells two lit ones apart when one hangs behind the other */
export function paperLantern() {
  const B = new Bld();
  const turn = (Math.PI * 2) / RIBS;
  const body = new T.Matrix4().makeScale(1, 0.86, 1).setPosition(0, -0.2, 0);
  for (let i = 0; i < RIBS; i++) {
    B.add(new T.SphereGeometry(0.17, 2, 10, i * turn, turn * (1 - WIDE)), PAPER, body);
    B.add(new T.SphereGeometry(0.176, 1, 10, (i + 1 - WIDE) * turn, turn * WIDE), RIB, body);
  }
  for (const y of [-0.05, -0.35]) B.add(new T.CylinderGeometry(0.08, 0.08, 0.04, 10), GOLD, new T.Matrix4().makeTranslation(0, y, 0));
  B.tube([0, 0, 0], [0, -0.05, 0], 0.008, '#222', 4);
  B.tube([0, -0.37, 0], [0, -0.55, 0], 0.02, GOLD, 5);
  return B.geo();
}
