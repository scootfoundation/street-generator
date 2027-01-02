// The keep-left sign on a traffic island: a blue disc with a white arrow, on a short grey post. Faces +z.
import * as T from 'three';
import { Bld } from '../geoms.js';
const ARROW = [[-0.055, 0.17], [0.055, 0.17], [0.055, -0.02], [0.14, -0.02], [0, -0.19], [-0.14, -0.02], [-0.055, -0.02]];
function sign(side) {
  const B = new Bld(), at = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z), y = 1.25;
  B.tube([0, 0, 0], [0, 1.5, 0], 0.03, '#8f9496', 10);
  B.add(new T.CylinderGeometry(0.3, 0.3, 0.012, 36), '#9a9fa1', at(0, y, 0.04).multiply(new T.Matrix4().makeRotationX(Math.PI / 2)));
  B.add(new T.CircleGeometry(0.297, 36), '#f4f5f4', at(0, y, 0.0475)).add(new T.CircleGeometry(0.28, 36), '#1457a8', at(0, y, 0.049));
  B.add(new T.ShapeGeometry(new T.Shape(ARROW.map(p => new T.Vector2(...p)))), '#f4f5f4', at(0, y, 0.051).multiply(new T.Matrix4().makeRotationZ((-side * Math.PI) / 4)));
  return [{ g: B.geo(), m: 'tint' }];
}
export const islandProps = P => {
  P.keepleft = sign(1);
  P.keepright = sign(-1);
};
