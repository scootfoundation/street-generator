// The ground of central Auckland: footpaths of dark sawn basalt, and mixed grey granite where people sit and where streets are shared.
// Auckland Council laid these on Queen Street and the streets off it from 2007. Roads with four lanes and more, such as Hobson Street,
// kept their concrete. No renderer in here.

const STONE = { flags: 'bluestone', pavers: 'bluestone', plaza: 'granite' };

/** does this street have the city centre's stone paving? */
export const inStone = R => !!R.geo && R.where.auckland && R.area.kind === 'centre' && R.area.road !== 'big';

/** turns the plain paving into stone. Called once the whole street is laid */
export function layStone(o) {
  for (const k of Object.keys(o.mesh)) {
    const [, plain, age = ''] = k.match(/^([a-z]+)(_fresh|_old)?$/) || [];
    if (!STONE[plain]) continue;
    const from = o.mesh[k];
    const to = o.m(STONE[plain] + age);
    const n = to.p.length / 3;
    for (const a of ['p', 'n', 'uv', 'c']) for (const v of from[a]) to[a].push(v);
    for (const i of from.i) to.i.push(i + n);
    delete o.mesh[k];
  }
}
