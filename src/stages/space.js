import * as THREE from 'three';
import { mesh, cow, framed, flat, house, windmill } from '../props.js';
import { sprite } from '../layers.js';
import { oil, canvas, toTexture, strokes, softDot, rnd } from '../textures.js';

export function space(painting) {
  const g = new THREE.Group(); g.scale.setScalar(1.5);
  // 渦巻銀河（＝Milky Way。注ぐほど白く輝く）
  const N = 5200, p = new Float32Array(N * 3), c = new Float32Array(N * 3), col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const r = Math.pow(Math.random(), .7) * 5.5, arm = (i % 3) * 2.094, a = arm + r * 1.05 + (Math.random() - .5) * .75 / (r * .35 + .4), th = (Math.random() - .5) * .5 * Math.exp(-r * .4);
    p.set([Math.cos(a) * r, th, Math.sin(a) * r], i * 3); col.setHSL(r < 1.3 ? .11 : .58 + Math.random() * .2, .75, r < 1.3 ? .72 : .6); c.set([col.r, col.g, col.b], i * 3);
  }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(p, 3)); gg.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const gm = new THREE.PointsMaterial({ size: .15, map: softDot, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .8 });
  const gal = new THREE.Points(gg, gm), tilt = new THREE.Group(); tilt.position.set(-.9, 1.5, -6.5); tilt.rotation.set(.85, 0, .35); tilt.add(gal); g.add(tilt);
  const glow = (x, y, z, s, color, op) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: op })); m.position.set(x, y, z); m.scale.setScalar(s); g.add(m); return m; };
  const core = glow(-.9, 1.5, -6.5, 4, '#ffd9a0', .5); glow(-4, 3, -12, 13, '#3a4fd0', .28); glow(5, -1, -12, 14, '#b0306a', .25); glow(1, 5, -13, 11, '#2a8a9a', .22);
  // 惑星
  const band = (hexes) => toTexture(canvas(256, 256, (x, w, h) => { hexes.forEach((q, i) => { x.fillStyle = q; x.fillRect(0, i * h / hexes.length, w, h / hexes.length + 1); }); strokes(x, w, h, hexes[1], { n: 300, angle: 0, len: 70, alpha: .3 }); }));
  const pl = [
    mesh(new THREE.SphereGeometry(.55, 36, 24), new THREE.MeshStandardMaterial({ map: band(['#c98a4a', '#e6c48a', '#a8603a', '#e8d0a0', '#b5763f', '#d9a86a']) }), 2.55, 3.0, -3.6, { cast: false }),
    mesh(new THREE.SphereGeometry(.34, 30, 20), new THREE.MeshStandardMaterial({ map: band(['#dfe8f0', '#2a5aa8', '#3f7f5a', '#2a5aa8', '#e6ecf0']) }), -1.75, .1, -1.6, { cast: false }),
  ];
  const ring = mesh(new THREE.RingGeometry(.72, 1.1, 60), new THREE.MeshStandardMaterial({ map: oil('#d9b98a', { n: 200 }), side: 2, transparent: true, opacity: .75 }), 0, 0, 0, { r: [1.25, .25, 0], cast: false }); pl[0].add(ring); g.add(...pl);
  // 地球には家と風車が刺さっている
  for (let i = 0; i < 5; i++) { const piv = new THREE.Group(); piv.rotation.set(rnd(-1, 1.6), 0, rnd(-1.7, 1.7)); const h = i === 4 ? windmill() : house(['#9c4a30', '#c9a56a', '#7d3b2b', '#b5763f'][i]); h.scale.setScalar(.15); h.position.y = .33; piv.add(h); pl[1].add(piv); }
  // 漂うもの：牛・パン・額縁・木靴
  const items = [];
  const add = (m, x, y, z, k) => { m.scale.multiplyScalar(k); m.position.set(x, y, z); Object.assign(m.userData, { x, y, z, a: rnd(0, 6), s: rnd(.15, .4) }); g.add(m); items.push(m); };
  add(cow(), -1.9, 2.9, -2.6, .5); add(cow(), 2.5, 1.6, -3, .42); add(cow(), -2.6, 1.7, -4, .5); add(cow(), 1.6, 3.9, -4.4, .5); add(cow(), -.5, 4.0, -5, .45);
  const paint = []; const put = (n, h, x, y, z) => { const q = sprite(n, h); q.userData.flat = true; add(q, x, y, z, 1); q.userData.flat = true; paint.push(q); };
  put('basket', .85, 2.9, .9, -1.6); put('pail', .6, -1.5, 3.3, -2); put('loaf', .6, -1.9, 1.25, -1.5); put('stove', .55, 3.0, 2.4, -2); put('tankard', .42, -.85, .9, -1.2); put('bread', .34, .2, 3.6, -1.8); put('bread', .28, 2.4, -.1, -1.4);
  const fr = framed(painting, 1.15); add(fr, -1.15, 2.05, -2.4, 1);
  // 流星
  const met = []; for (let i = 0; i < 4; i++) { const m = mesh(new THREE.PlaneGeometry(1.6, .025), new THREE.MeshBasicMaterial({ color: '#fff4d8', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0, 0, { cast: false, recv: false }); g.add(m); met.push(m); }
  return {
    group: g, zeroG: true, maid: ['#dcd6f4', '#0a0820'],
    mood: { key: '#ffe6c4', keyI: 3.6, keyPos: [-5, 4, 4], hemi: ['#6c7cf0', '#7a2f66', 1.1], exposure: .9, sky: ['#05061a', '#10103a', '#1c0b30', '#2a2466'], cover: .38, stars: 1.3 },
    update(dt, t, s) {
      gal.rotation.y -= dt * (.05 + s.flow * .5 + s.fill * .12); gm.opacity = .5 + s.fill * .5; gm.size = .14 + s.fill * .05; core.material.opacity = .4 + s.fill * .5; core.scale.setScalar(3.2 + s.fill * 3 + Math.sin(t * 3) * .1);
      pl.forEach((q, i) => q.rotation.y += dt * (.12 + i * .25));
      const pull = s.fill * .18;   // 盃に少しずつ引き寄せられる
      items.forEach((m, i) => { const u = m.userData, a = u.a + t * u.s; m.position.set(u.x * (1 - pull) + Math.sin(a) * .18, u.y * (1 - pull * .5) + Math.cos(a * .8) * .16, u.z); if (m === fr) m.rotation.set(Math.sin(a) * .3, .3 + Math.sin(a * .7) * .5, .2 + Math.sin(a * .5) * .3); else if (u.flat) m.rotation.set(0, Math.sin(a) * .5, a * .6); else m.rotation.set(a * .7, a, a * .5); });
      met.forEach((m, i) => { const k = ((t * .35 + i * .27) % 1); m.position.set(4 - k * 9, 5 - k * 3 + i * .3, -7 - i); m.rotation.z = .32; m.material.opacity = Math.sin(k * Math.PI) * (i / 4 < .3 + s.fill ? .8 : 0); });
    },
  };
}
