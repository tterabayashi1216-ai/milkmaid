import * as THREE from 'three';
import { mesh, flat, house, windmill, waterwheel, cow, framed, dust } from '../props.js';
import { oilMat, oil, rnd, softDot } from '../textures.js';
import { sprite } from '../layers.js';

export function canal(painting) {
  const g = new THREE.Group(); g.scale.setScalar(1.5);
  // 運河の水面
  const wm = new THREE.MeshStandardMaterial({ map: oil('#33566b', { n: 800, angle: 0, len: 60, varL: .09, repeat: [6, 9] }), roughness: 0.28, metalness: .1 });
  const wu = { t: { value: 0 } };
  wm.onBeforeCompile = s => {
    s.uniforms.uT = wu.t; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(vec3(-.16*cos(position.x*7.+uT*1.6)-.07*cos(position.x*17.-uT*2.),-.12*cos(position.y*9.-uT*1.3),1.));\n#ifdef USE_TANGENT\nvec3 objectTangent=vec3(tangent.xyz);\n#endif');
  };
  g.add(mesh(new THREE.PlaneGeometry(16, 34, 150, 220), wm, 0, 0, -8, { r: [-Math.PI / 2, 0, 0], cast: false }));
  // 両岸と家並み
  const bank = oilMat('#7a6a52', { n: 400, angle: 0, repeat: [8, 1] }), grass = oilMat('#5f6a34', { n: 700, len: 14, repeat: [6, 8] });
  const cols = ['#84442f', '#a8763f', '#6b3a2c', '#c4aa72', '#7a5a48', '#4f6070', '#93583a'];
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(12, 0.34, 26), bank, s * 7.95, 0, -10.7), mesh(new THREE.PlaneGeometry(12, 26), grass, s * 7.96, 0.172, -10.7, { r: [-Math.PI / 2, 0, 0], cast: false }));
    for (let i = 0; i < 13; i++) { const w = rnd(.55, .75), h = house(cols[(i * 3 + (s > 0 ? 2 : 0)) % 7], w, rnd(1.15, 1.75)); h.position.set(s * 2.55, 0.16, 0.6 - i * 0.78); h.rotation.y = -s * Math.PI / 2 * .93; g.add(h); }
  }
  for (let i = 0; i < 9; i++) { const h = house(cols[i % 7], .7, rnd(1.2, 1.9)); h.position.set(-3 + i * .75, 0.1, -10.5); g.add(h); }
  // 教会の塔
  const tower = new THREE.Group(); tower.add(mesh(new THREE.BoxGeometry(.7, 3.2, .7), oilMat('#a08a68', { n: 300 }), 0, 1.6, 0), mesh(new THREE.ConeGeometry(.55, 1.6, 4), flat('#46525c'), 0, 4, 0, { r: [0, Math.PI / 4, 0] })); tower.position.set(-1.6, 0, -11.5); g.add(tower);
  // 風車と水車
  const mills = [[-3.9, 0.17, -3.4, 1.55], [4.3, 0.17, -5.5, 1.9], [-4.6, 0.17, -7.5, 1.4]].map(([x, y, z, k]) => { const m = windmill(); m.position.set(x, y, z); m.scale.setScalar(k); m.rotation.y = -x * .08; g.add(m); return m.userData.sails; });
  const wheel = waterwheel(); wheel.position.set(-1.78, .3, -1.35); wheel.rotation.y = .5; g.add(wheel);
  // 木・牛・人
  const leaf = oilMat('#55702f', { n: 500, len: 14, varL: .12 }), sph = new THREE.IcosahedronGeometry(1, 2);
  for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, z = .9 - i * .82, x = s * rnd(2.05, 2.2); g.add(mesh(new THREE.CylinderGeometry(.02, .03, .4, 6), flat('#4a3322'), x, .36, z), mesh(sph, leaf, x, .68, z, { s: [.17, .23, .17] })); }
  const cows = [[-1.98, .17, 1.35, .3, 2.6], [2.02, .17, 1.0, .26, .4]].map(([x, y, z, k, r]) => { const c = cow(); c.position.set(x, y, z); c.scale.setScalar(k); c.rotation.y = r; g.add(c); return c; });
  const folk = []; for (let i = 0; i < 18; i++) { const s = i % 2 ? 1 : -1, p = new THREE.Group(); p.add(mesh(new THREE.ConeGeometry(.045, .15, 8), flat(['#2a4a7a', '#8a2f22', '#3a3a36', '#c29a3a'][i % 4]), 0, .075, 0), mesh(new THREE.SphereGeometry(.028, 8, 8), flat('#e0b08a'), 0, .17, 0)); p.position.set(s * rnd(1.99, 2.1), .17, 1.2 - i * .24); p.userData = { y: .17, ph: rnd(0, 6) }; g.add(p); folk.push(p); }
  // 小舟たち
  const boats = []; for (let i = 0; i < 5; i++) { const b = new THREE.Group(); b.add(mesh(new THREE.SphereGeometry(.2, 16, 8, 0, 6.3, 1.57, 1.57), flat('#5a3a22', { side: 2 }), 0, .1, 0, { s: [1.6, .6, .7] }), mesh(new THREE.PlaneGeometry(.3, .4), flat(i % 2 ? '#e9dfc6' : '#b5673c', { side: 2 }), .02, .38, 0, { r: [0, .3, 0] })); b.position.set(rnd(-1.4, 1.4), 0, -2.8 - i * 1.5); b.userData.ph = rnd(0, 6); g.add(b); boats.push(b); }
  // 抜け出してきた額縁
  const fr = framed(painting, 1.5); fr.position.set(-1.05, .72, -2.5); fr.rotation.set(-.12, .35, .1); g.add(fr);
  // 水から立つ女の足もとの波、水辺に置かれた原画の小物
  const foam = mesh(new THREE.PlaneGeometry(2.7, .7), new THREE.MeshBasicMaterial({ map: softDot, color: '#dfe9e6', transparent: true, opacity: .55, depthWrite: false }), 1.12, .012, -.5, { r: [-Math.PI / 2, 0, 0], cast: false, recv: false }); g.add(foam);
  const put = (n, h, x, y, z) => { const q = sprite(n, h); q.position.set(x, y + h / 2, z); g.add(q); return q; };
  put('stove', .5, 2.35, .15, .9); put('loaf', .42, -2.45, .15, .75);
  const float = [put('basket', .62, -.75, -.12, -1.7), put('tankard', .4, -1.35, -.06, .15)];
  const d = dust(70, [-2.5, 2.5, .3, 3.6, -3, 2], '#fff0c0', .015); g.add(d);
  return {
    group: g, water: true, hasPuddle: true, maid: ['#f6efdf', '#0a0d10'],
    mood: { key: '#fff0cf', keyI: 4.4, keyPos: [-5, 6, 4], hemi: ['#b9d3e8', '#6d6a48', 1.15], exposure: .74, sky: ['#4c76a0', '#ddd9c4', '#8a9a98', '#f3ead2'], cover: .7, fog: ['#c3cbc4', 14, 52] },
    update(dt, t, s) {
      wu.t.value = t; d.tick(t); const k = s.flow;
      mills.forEach((m, i) => m.rotation.z -= dt * (.6 + i * .15 + k * 5)); wheel.rotation.z += dt * (.5 + k * 6);
      folk.forEach(p => { p.position.y = p.userData.y + Math.abs(Math.sin(t * (5 + k * 6) + p.userData.ph)) * .12 * (k + s.panic) ; });
      cows.forEach((c, i) => c.rotation.z = Math.sin(t * 9 + i) * .12 * (k + s.panic));
      boats.forEach((b, i) => { b.position.y = Math.sin(t * 1.5 + b.userData.ph) * .02; b.rotation.z = Math.sin(t * 1.2 + b.userData.ph) * (.06 + .15 * k); });
      foam.material.opacity = .4 + .15 * Math.sin(t * 2); foam.scale.setScalar(1 + .05 * Math.sin(t * 1.6)); float.forEach((q, i) => { q.position.y += (Math.sin(t * 1.3 + i * 2) * .02 + [.19, .14][i] - q.position.y) * .1; q.rotation.z = Math.sin(t * 1.1 + i) * .09 * (1 + k); });
      fr.rotation.z = .1 + Math.sin(t * .8) * .03; fr.position.y = .72 + Math.sin(t * .9) * .03;
    },
  };
}
