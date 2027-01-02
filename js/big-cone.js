// The big plastic ice cream that stands outside a corner dairy.
import * as T from 'three';
import { Bld } from './geoms.js';

/** a cone as tall as a child, made of moulded plastic, on a weighted base */
function bigCone(lo) {
  const B = new Bld();
  const around = lo ? 10 : 28;
  const col = h => new T.Color(h);
  // the wafer: a raised grid on the slant
  const points = [];
  for (let i = 0; i <= (lo ? 2 : 22); i++) {
    const t = i / (lo ? 2 : 22);
    points.push(new T.Vector2(0.045 + 0.185 * t, 0.1 + 0.72 * t));
  }
  const wafer = new T.LatheGeometry(points, lo ? around : 44);
  const p = wafer.attributes.position;
  const shade = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const y = p.getY(i);
    const ridge = Math.max(Math.cos(a * 11 + y * 26), Math.cos(a * 11 - y * 26)) ** 4;
    shade[i] = lo ? 0.85 : 0.68 + 0.32 * ridge;
    const k = lo ? 1 : 1 + 0.03 * ridge;
    p.setXYZ(i, p.getX(i) * k, y, p.getZ(i) * k);
  }
  wafer.computeVertexNormals();
  const from = B.c.length;
  B.add(wafer, '#d99a48');
  for (let i = 0; i < p.count; i++) for (let j = 0; j < 3; j++) B.c[from + i * 3 + j] *= shade[i];
  B.add(new T.CylinderGeometry(0.255, 0.225, 0.11, around), '#c98a3c', new T.Matrix4().makeTranslation(0, 0.86, 0));
  // soft serve, piped round and up to a curl
  const turns = 3.4;
  const n = lo ? 20 : 96;
  const path = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = t * turns * 6.283;
    const q = 0.155 * (1 - t) ** 0.8;
    path.push(new T.Vector3(Math.cos(a) * q, 0.96 + t * 0.46, Math.sin(a) * q));
  }
  const swirl = new T.TubeGeometry(new T.CatmullRomCurve3(path), n, 1, lo ? 5 : 10);
  const s = swirl.attributes.position;
  const ring = (lo ? 5 : 10) + 1;
  for (let i = 0; i < s.count; i++) {
    const t = ((i / ring) | 0) / n;
    const c = path[(i / ring) | 0];
    const fat = 0.125 * (1 - t) ** 0.7 + 0.008;
    s.setXYZ(i, c.x + (s.getX(i) - c.x) * fat, c.y + (s.getY(i) - c.y) * fat * 0.85, c.z + (s.getZ(i) - c.z) * fat);
  }
  swirl.computeVertexNormals();
  B.add(swirl, col('#f4ead2')).add(new T.SphereGeometry(0.17, around, 8), '#efe4ca', new T.Matrix4().makeTranslation(0, 0.98, 0));
  B.box(0.13, 1.28, 0.03, 0.045, 0.34, 0.045, '#4a2a1a', 0, 0.4, -0.42);
  B.add(new T.CylinderGeometry(0.25, 0.28, 0.1, around), '#c8d0d2', new T.Matrix4().makeTranslation(0, 0.05, 0));
  return B.geo();
}
export const bigCones = () => ({ goods_cone: [{ g: bigCone(), m: 'gloss' }], goods_cone_lo: [{ g: bigCone(true), m: 'gloss' }] });
