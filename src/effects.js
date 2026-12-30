import * as THREE from 'three';
import { rays, softDot } from './textures.js';
// 判定の瞬間の光の爆発と金の粒

export class Effects {
  constructor(scene) {
    const sp = (map, color) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, opacity: 0 })); s.renderOrder = 5; scene.add(s); return s; };
    this.ray = sp(rays, '#ffdc8a'); this.glow = sp(softDot, '#fff0c4'); this.life = 0; this.pow = 0;
    this.light = new THREE.PointLight('#ffd890', 0, 9); scene.add(this.light);
    const N = this.N = 260, g = this.g = new THREE.BufferGeometry(); this.p = new Float32Array(N * 3).fill(-99); this.v = new Float32Array(N * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    this.pts = new THREE.Points(g, new THREE.PointsMaterial({ map: softDot, color: '#ffd062', size: .1, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.pts.frustumCulled = false; scene.add(this.pts);
    this.ringM = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 72), new THREE.MeshBasicMaterial({ color: '#ffe3a0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: 2 })); this.ringM.rotation.x = -Math.PI / 2; scene.add(this.ringM);
  }
  burst(x, y, z, pow) {
    this.life = 1; this.pow = pow; for (const s of [this.ray, this.glow, this.ringM]) s.position.set(x, y + .03, z); this.light.position.set(x, y + .7, z + .3);
    const n = Math.round(this.N * pow);
    for (let i = 0; i < this.N; i++) { if (i >= n) { this.p[i * 3 + 1] = -99; continue; } const a = Math.random() * 6.283, s = 1 + Math.random() * 3.2; this.p.set([x + Math.cos(a) * .5, y, z + Math.sin(a) * .4], i * 3); this.v.set([Math.cos(a) * s * .7, 1.5 + Math.random() * 3.6, Math.sin(a) * s * .7], i * 3); }
  }
  update(dt) {
    if (this.life <= 0) { this.pts.visible = this.ray.visible = this.glow.visible = this.ringM.visible = false; this.light.intensity = 0; return; }
    this.pts.visible = this.ray.visible = this.glow.visible = this.ringM.visible = true;
    this.life -= dt / 1.7; const l = Math.max(0, this.life), k = 1 - l, e = 1 - (1 - k) ** 4;
    this.ray.material.opacity = l * l * 1.1 * this.pow; this.ray.scale.setScalar(1.5 + e * 6.5 * this.pow); this.ray.material.rotation += dt * .5;
    this.glow.material.opacity = l ** 4 * this.pow; this.glow.scale.setScalar(1 + e * 4); this.ringM.material.opacity = l ** 3; this.ringM.scale.setScalar(.6 + e * 3.4 * this.pow); this.light.intensity = 24 * l ** 3 * this.pow;
    this.pts.material.opacity = Math.min(1, l * 2);
    for (let i = 0; i < this.N; i++) { const o = i * 3; this.v[o + 1] -= 4.2 * dt; this.p[o] += this.v[o] * dt; this.p[o + 1] += this.v[o + 1] * dt; this.p[o + 2] += this.v[o + 2] * dt; } this.g.attributes.position.needsUpdate = true;
  }
}
