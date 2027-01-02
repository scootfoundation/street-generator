// What stands beyond the street: landmarks and taller buildings further off.
import * as T from 'three';
import { fetchSurvey } from '../around/survey.js';
import { clearOf, fetchHorizon, horizonOf } from '../real/horizon.js';
import { fetchLandmarks, known, landmarks, siteOf, skyline } from '../real/landmarks.js';

export const beyond = {
  /** the skyline round a street; fetched once for each place, then added to the picture */
  marks() {
    const S = this.S,
      at = siteOf(S.st);
    if (!at) return;
    if (!known(at))
      return void (this.sky3 = fetchLandmarks(at).then(l => {
        if (this.S !== S) return;
        if (!l.length) return this.horizon(at);
        if (this.rendering) return void ((this.built = null), this.onland?.());
        S.sky = skyline(S);
        if (S.sky.some(q => q.d < 900)) ((this.built = null), this.onland?.());
        else {
          this.marks();
          this.moved = true;
        }
      })); // one close by takes the place of a plain building, so the street is built again
    this.air.value = 0.00004 / this.scene.fog.density;
    this.stand(landmarks(S));
    this.horizon(at);
  },

  /** taller buildings further off, asked for only once the street is up. Without them the street is still complete */
  horizon(at) {
    if (!this.S.st.real) return; // Dominion Road has them in the app's own files
    const S = this.S,
      add = l => {
        const far = clearOf(l, S.sky);
        S.sky = [...S.sky, ...far];
        this.stand(landmarks({ ...S, sky: far }));
        this.moved = true;
      },
      have = horizonOf(at);
    if (have) return add(have);
    this.far3 = fetchHorizon(at).then(l => this.S === S && !this.rendering && add(l));
  },

  stand(groups) {
    for (const g of groups)
      for (const k in g.mesh) {
        const q = g.mesh[k],
          b = new T.BufferGeometry();
        for (const [n, a, s] of [
          ['position', q.p, 3],
          ['normal', q.n, 3],
          ['uv', q.uv, 2],
          ['color', q.c, 3],
          ['low', q.f, 1],
        ])
          b.setAttribute(n, new T.Float32BufferAttribute(a, s));
        if (q.g) b.userData.glow = new Float32Array(q.g);
        b.setIndex(new T.Uint32BufferAttribute(q.i, 1));
        const m = new T.Mesh(b, this.M['mark_' + k]);
        m.castShadow = m.receiveShadow = g.near;
        m.userData.far = g.near ? 0 : g.d;
        this.world.add(m);
      }
  },

  /** wait until the skyline of a street is there. Call before taking a picture, and before build() where there is no live view to add it later */
  async ready(st) {
    const at = siteOf(st);
    if (!at) return;
    await Promise.all([known(at) || fetchLandmarks(at), fetchSurvey(at)]);
    await this.sky3;
    if (!st.real) return;
    await Promise.race([fetchHorizon(at), new Promise(r => setTimeout(r, 12000))]); // a picture is worth a short wait
    await this.far3;
  },
};
