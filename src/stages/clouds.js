import * as THREE from 'three';
import { mesh, flat, cow, framed, dust, windmill } from '../props.js';
import { oilMat, softDot, rnd } from '../textures.js';
import { sprite } from '../layers.js';

const A = { key: '#ffb46a', sky: ['#3d5f9e', '#ff9c5c', '#c9607a', '#ffd9b0'], hemi: ['#ffc3a0', '#8a5a8a', 1.15], fog: '#f09a72', stars: 0, keyI: 4.2 };
const B = { key: '#c9d3ff', sky: ['#0b1238', '#39408c', '#2b2a62', '#6a6ab0'], hemi: ['#7d8be0', '#3a2f66', 1.1], fog: '#33367c', stars: 1, keyI: 3.0 };

export function clouds(painting) {
  const g = new THREE.Group(); g.scale.setScalar(1.55);
  const N = 420, puff = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 3), oilMat('#f3ece6', { n: 300, varL: .04 }, { roughness: 1 }), N), o = new THREE.Object3D();
  puff.castShadow = false; puff.receiveShadow = true; const P = [];
  for (let i = 0; i < N; i++) { const z = rnd(-26, 2.4), near = z > -2.5; const x = rnd(-1, 1) * (3.5 - z * .75), s = near ? rnd(.45, .85) : rnd(.7, 1.9); P.push([x, (near ? -1.35 : -1.7) + rnd(-.2, .25) - Math.max(0, s - 1) * .4, z, s, rnd(0, 6)]); }
  g.add(puff);
  const cows = [0, 1, 2, 3].map(i => { const c = cow(); c.scale.setScalar([.62, .4, .5, .34][i]); g.add(c); return c; });
  const mill = windmill(); mill.scale.setScalar(.9); mill.position.set(-2.2, -.75, -3); mill.rotation.set(.05, .4, .14); g.add(mill);
  const fr = framed(painting, 1.25); g.add(fr);
  // 原画の小物が風に流されていく
  const junk = [['basket', .8], ['pail', .62], ['loaf', .5], ['stove', .5], ['tankard', .42], ['bread', .36]].map(([n, h], i) => { const q = sprite(n, h); q.userData = { v: .16 + i * .035, o: i * 1.63, y: [1.9, .75, 2.7, .5, 1.4, 3.1][i], z: -1.5 - (i % 3) * .7 }; g.add(q); return q; });
  const birds = []; for (let i = 0; i < 7; i++) { const b = new THREE.Group(); for (const s of [-1, 1]) { const w = mesh(new THREE.PlaneGeometry(.3, .08), flat('#f6efe0', { side: 2 }), s * .14, 0, 0, { cast: false }); const h = new THREE.Group(); h.add(w); h.userData.s = s; b.add(h); } b.scale.setScalar(.8); g.add(b); birds.push(b); }
  const streak = dust(130, [-3.5, 3.5, -.4, 3.8, -3, 2.2], '#ffe8d0', .02); g.add(streak);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot, color: '#ffcf80', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: .4 })); halo.scale.setScalar(4.6); halo.position.set(0, .2, -.9); halo.renderOrder = -5; g.add(halo);
  let cur = 0; const ca = new THREE.Color(), cb = new THREE.Color(), mix = (a, b, k) => ca.set(a).lerp(cb.set(b), k);
  return {
    group: g,
    mood: { key: A.key, keyI: A.keyI, keyPos: [-5, 3.4, 4], hemi: A.hemi, exposure: .86, sky: A.sky, cover: .55, fog: [A.fog, 12, 46] },
    enter(s3d, round) { cur = round; this.apply(s3d, round); },
    apply(s, k) {
      const u = s.sky.material.uniforms; ['uTop', 'uMid', 'uLow', 'uCloud'].forEach((n, i) => u[n].value.copy(mix(A.sky[i], B.sky[i], k)));
      u.uStars.value = k; s.key.color.copy(mix(A.key, B.key, k)); s.key.intensity = A.keyI + (B.keyI - A.keyI) * k; s.hemi.color.copy(mix(A.hemi[0], B.hemi[0], k)); s.hemi.groundColor.copy(mix(A.hemi[1], B.hemi[1], k)); if (s.scene.fog) s.scene.fog.color.copy(mix(A.fog, B.fog, k));
      halo.material.opacity = .42 * (1 - k);
    },
    update(dt, t, s) {
      const w = s.wind;
      // 満ちていくほど夕焼けが夜へ進む
      const goal = Math.min(1, s.round * .7 + s.fill * .35); cur += (goal - cur) * Math.min(1, dt * 1.5); this.apply(s.s3d, cur);
      for (let i = 0; i < N; i++) { const p = P[i]; o.position.set(p[0] + Math.sin(t * .15 + p[4]) * .25 + w * .1, p[1] + Math.sin(t * .4 + p[4]) * .06, p[2]); o.scale.set(p[3] * 1.25, p[3] * .8, p[3]); o.updateMatrix(); puff.setMatrixAt(i, o.matrix); } puff.instanceMatrix.needsUpdate = true;
      cows.forEach((c, i) => { const a = t * (.28 + i * .05) + i * 1.7, k = (a % 3.2) / 3.2; c.position.set(4.4 - k * 9.5, .5 + i * .35 + Math.sin(k * Math.PI) * (1.6 + i * .25), -2.7 - i * 1.0); c.rotation.set(0, .2, (k - .5) * 1.4 + s.flow * Math.sin(t * 12) * .15); });
      mill.userData.sails.rotation.z -= dt * (1 + Math.abs(w) * 3); mill.position.y = -.75 + Math.sin(t * .6) * .1;
      fr.position.set(-1.35 + Math.sin(t * .3) * .2, 2.35 + Math.sin(t * .5) * .15, -2.6); fr.rotation.set(Math.sin(t * .4) * .15, .35 + Math.sin(t * .3) * .25, -.15 + w * .12);
      junk.forEach((q, i) => { const u = q.userData; q.position.set(((t * u.v + u.o) % 9.6) - 4.4, u.y + Math.sin(t * .7 + i) * .2, u.z); q.rotation.z = Math.sin(t * .5 + i * 2) * .5 + w * .15; q.material.uniforms.uTint.value.copy(s.maid.u.uTint.value); });
      s.maid.u.uTint.value.copy(mix('#ffd3a4', '#8d97d8', cur)); s.maid.u.uAmb.value.copy(mix('#2a0f10', '#0c0f2c', cur)); fr.userData.pic.material.uniforms.uTint.value.copy(s.maid.u.uTint.value);
      birds.forEach((b, i) => { b.position.set(((t * .5 + i * .9) % 9) - 4.5, 2.9 + Math.sin(t * .5 + i) * .3, -4 - i * .3); b.children.forEach(h => h.rotation.z = h.userData.s * Math.sin(t * 8 + i) * .5); });
      streak.tick(t * 2); streak.position.x = w * .5;
    },
  };
}
