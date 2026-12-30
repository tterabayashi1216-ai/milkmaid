import * as THREE from 'three';
import { clamp, smooth } from './config.js';
import { LIP } from './figure.js';
import { milkMat, milkU } from './milkskin.js';
// 牛乳：流れ（チューブ）／液面（波紋）／泡／飛沫／無重力の球

const G = 11, SEG = 64, RAD = 20, NR = 18, NT = 120, R = Math.random;
const NI = 9;   // 壺の中から注ぎ口までの輪の数
const obj = new THREE.Object3D(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

export class Milk {
  constructor(scene) {
    this.scene = scene;
    // 流れ
    const g = this.sg = new THREE.BufferGeometry(), idx = [];
    const rings = NI + SEG + 1; this.sp = new Float32Array(rings * RAD * 3); this.sn = new Float32Array(rings * RAD * 3); this.sf = new Float32Array(rings * RAD * 3);
    for (let i = 0; i < rings - 1; i++) for (let j = 0; j < RAD; j++) { const a = i * RAD + j, b = i * RAD + (j + 1) % RAD; idx.push(a, a + RAD, b, b, a + RAD, b + RAD); }
    g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(this.sp, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.sn, 3)); g.setAttribute('fl', new THREE.BufferAttribute(this.sf, 3));
    this.stream = new THREE.Mesh(g, milkMat('STREAM', { side: THREE.DoubleSide })); this.stream.frustumCulled = false; this.stream.castShadow = true; scene.add(this.stream);
    // 液面
    const d = this.dg = new THREE.BufferGeometry(), di = [];
    this.dp = new Float32Array((1 + NR * NT) * 3); d.setAttribute('position', new THREE.BufferAttribute(this.dp, 3)); d.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.dp.length), 3));
    for (let j = 0; j < NT; j++) { di.push(0, 1 + (j + 1) % NT, 1 + j); for (let i = 0; i < NR - 1; i++) { const a = 1 + i * NT + j, b = 1 + i * NT + (j + 1) % NT; di.push(a, b, a + NT, b, b + NT, a + NT); } }
    const mq = new Float32Array((1 + NR * NT) * 2); for (let i = 0; i < NR; i++) for (let j = 0; j < NT; j++) { const o = (1 + i * NT + j) * 2, a = j / NT * 6.28319; mq[o] = Math.cos(a) * (i + 1) / NR; mq[o + 1] = Math.sin(a) * (i + 1) / NR; }
    d.setAttribute('mq', new THREE.BufferAttribute(mq, 2)); d.setIndex(di); this.disc = new THREE.Mesh(d, milkMat('DISC')); this.disc.receiveShadow = true; this.disc.frustumCulled = false;
    // 泡・飛沫・球
    const inst = (n, geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; for (let i = 0; i < n; i++) m.setMatrixAt(i, HIDE); return m; };
    const sph = new THREE.SphereGeometry(1, 16, 12);
    this.foamM = inst(110, sph, milkMat('')); this.foam = Array.from({ length: 110 }, () => ({ life: 0 }));
    this.dropM = inst(420, sph, milkMat('')); this.dropM.castShadow = true; scene.add(this.dropM); this.drops = Array.from({ length: 420 }, () => ({ life: 0 })); this.di = 0;
    this.blobM = inst(110, new THREE.SphereGeometry(1, 30, 22), milkMat('')); this.blobM.castShadow = true; scene.add(this.blobM); this.blobs = [];
    // 水たまり：ふちが丸く盛り上がった、いびつな円
    const pg = new THREE.BufferGeometry(), pr = [0, .3, .6, .8, .9, .96, 1], pv = [], pi = [], PN = 120;
    pr.forEach((q, i) => { for (let k = 0; k < PN; k++) { const a = k / PN * 6.28319, w = 1 + q * (.1 * Math.sin(a * 3 + 1) + .07 * Math.sin(a * 5 + 2) + .04 * Math.sin(a * 9)); pv.push(Math.cos(a) * q * w, Math.sqrt(1 - q ** 6), Math.sin(a) * q * w); if (i < pr.length - 1) { const u = i * PN + k, v = i * PN + (k + 1) % PN; pi.push(u, v, u + PN, v, v + PN, u + PN); } } });
    pg.setIndex(pi); pg.setAttribute('position', new THREE.Float32BufferAttribute(pv, 3)); pg.computeVertexNormals();
    this.puddle = new THREE.Mesh(pg, milkMat('', { side: THREE.DoubleSide })); this.puddle.receiveShadow = true; this.puddle.visible = false; scene.add(this.puddle);
    this.land = new THREE.Vector3(); this.T = 0.4; this.reset();
  }
  setVessel(v) { this.v = v; v.group.add(this.disc, this.foamM); milkU.uBleed.value.set(v.bleed); this.reset(); }
  reset() {
    this.on = false; this.head = this.tail = 0; this.rip = 0; this.slosh = 0; this.sv = 0; this.level = 0; this.spill = 0; this.blobs.length = 0; this.foamAcc = this.dropAcc = 0;
    for (const f of this.foam) f.life = 0; for (const f of this.drops) f.life = 0; this.v?.flood.update(0); this.puddle.visible = false; milkU.uOver.value = 0;
    for (const m of [this.foamM, this.dropM, this.blobM]) { for (let i = 0; i < m.count; i++) m.setMatrixAt(i, HIDE); m.instanceMatrix.needsUpdate = true; } this.stream.visible = false;   // 場面が変わったら宙のしずくも消す
  }
  get landed() { return this.on && this.head >= this.T; }
  get airborne() { return this.on || this.blobs.length > 0; }
  get inflight() { let s = 0; for (const b of this.blobs) s += b.vol; return s; }
  emit(vol) { this.blobs.push({ t: 0, vol, a: R() * 6.28, r: .16 + R() * .34, dur: .78 + R() * .12, w: R() * 6 }); }
  splash(p, n, pow, up = 1, size = 1) {
    for (let i = 0; i < n; i++) { const f = this.drops[this.di = (this.di + 1) % this.drops.length], a = R() * 6.283, s = pow * (.3 + R() * .7);
      f.x = p.x; f.y = p.y; f.z = p.z; f.vx = Math.cos(a) * s * .55; f.vz = Math.sin(a) * s * .55; f.vy = s * up * (.7 + R() * .6); f.r = (.005 + R() ** 2 * .02) * size; f.life = 1.3; f.long = 0; }
  }
  // 流れから離れて落ちる、速いほど細長いしずく
  drip(p, vy, r) { const f = this.drops[this.di = (this.di + 1) % this.drops.length]; f.x = p.x; f.y = p.y; f.z = p.z; f.vx = (R() - .5) * .06; f.vz = (R() - .5) * .06; f.vy = -vy; f.r = r; f.life = 1; f.long = 1; }
  // s: {flow, fill, wind, zeroG, thrill}
  update(dt, t, s) {
    const v = this.v; if (!v) return;
    const gx = v.group.position.x, gy = v.group.position.y;
    const surf = v.surface(clamp(s.fill)), sy = gy + surf.y;
    this.land.set(gx + (v.blobs ? 0 : gx * -.35), sy, 0);
    // ---- 流れ ----
    const T = this.T = Math.sqrt(2 * Math.max(.08, LIP.y - sy) / G);
    if (!v.blobs) {
      if (s.flow > .02 && !this.on) { this.on = true; this.head = this.tail = 0; }
      if (this.on) { this.head = Math.min(T, this.head + dt * 1.5); if (s.flow <= .02) { this.tail += dt * 2.6; if (this.tail >= this.head) this.on = false; } else this.tail = 0; }
      this.w = s.flow > .02 ? s.flow : (this.w || 0) * Math.exp(-dt * 6);
    }
    this.stream.visible = this.on; if (this.on) this.buildStream(t, T, s);
    const hit = this.landed;
    // ---- 液面 ----
    this.rip += ((hit ? 1 : this.blobHit > 0 ? .8 : .05) - this.rip) * Math.min(1, dt * 5); this.blobHit = Math.max(0, (this.blobHit || 0) - dt * 4);
    const acc = -(gx - (this.pgx ?? gx)) / Math.max(dt, .001); this.pgx = gx; this.sv += (-this.slosh * 60 - this.sv * 2.2 + acc * 9) * dt; this.slosh = clamp(this.slosh + this.sv * dt, -.12, .12);
    this.disc.visible = s.fill > .002; if (this.disc.visible) this.buildDisc(t, surf, s);
    // ---- 泡と飛沫 ----
    const lx = this.land.x - gx, amount = hit ? s.flow : this.blobHit;
    milkU.uMT.value = t; milkU.uLand.value.set(lx, 0); milkU.uRip.value = this.rip; milkU.uFill.value = clamp(s.fill);
    this.foamAcc += dt * 62 * amount; while (this.foamAcc > 1) { this.foamAcc--; const f = this.foam.find(f => f.life <= 0); if (f) { const a = R() * 6.283; Object.assign(f, { x: lx + Math.cos(a) * .07, z: Math.sin(a) * .07, vx: Math.cos(a) * (.1 + R() * .34), vz: Math.sin(a) * (.1 + R() * .34), r: .005 + R() ** 2 * .02, life: .4 + R() * 1.1, max: 1.5 }); } }
    this.foam.forEach((f, i) => {
      if (f.life > 0) { f.life -= dt; f.x += f.vx * dt; f.z += f.vz * dt; f.vx *= 1 - dt * 1.6; f.vz *= 1 - dt * 1.6; const [ox, oz] = v.outline(Math.atan2(f.z, f.x)); if (Math.hypot(f.x, f.z) > Math.hypot(ox, oz) * surf.r - .06) f.vx = f.vz = 0;
        const k = Math.min(1, f.life * 9) * f.r; obj.position.set(f.x, surf.y + this.slosh * f.x, f.z); obj.scale.set(k, k * .55, k); obj.rotation.set(0, 0, 0); obj.updateMatrix(); this.foamM.setMatrixAt(i, obj.matrix); } else this.foamM.setMatrixAt(i, HIDE);
    }); this.foamM.instanceMatrix.needsUpdate = true;
    if (hit) { this.dropAcc += dt * 34 * s.flow; while (this.dropAcc > 1) { this.dropAcc--; this.splash(this.land, 1, 1.5); } }
    const gr = s.zeroG ? 0 : 7;
    this.drops.forEach((f, i) => {
      if (f.life > 0) { f.life -= dt; f.vy -= (f.long ? 10 : gr) * dt; if (s.zeroG) { const q = 1 - dt * 1.2; f.vx *= q; f.vy *= q; f.vz *= q; } f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; if (f.y < -1.5) f.life = 0;
        const k = f.r * Math.min(1, f.life * 4), st = s.zeroG ? 1 : f.long ? 1.5 + Math.min(3.5, Math.abs(f.vy) * 1.1) : 1 + Math.min(1.2, Math.abs(f.vy) * .25); obj.position.set(f.x, f.y, f.z); obj.scale.set(k, k * st, k); obj.rotation.set(0, 0, 0); obj.updateMatrix(); this.dropM.setMatrixAt(i, obj.matrix); } else this.dropM.setMatrixAt(i, HIDE);
    }); this.dropM.instanceMatrix.needsUpdate = true;
    // ---- 無重力の球 ----
    let got = 0;
    if (v.blobs) {
      for (let i = this.blobs.length - 1; i >= 0; i--) { const b = this.blobs[i]; b.t += dt / b.dur; if (b.t >= 1) { got += b.vol; this.blobs.splice(i, 1); this.blobHit = 1; if (R() < .5) this.splash(this.land, 2, .7); } }
      for (let i = 0; i < 110; i++) { const b = this.blobs[i]; if (!b) { this.blobM.setMatrixAt(i, HIDE); continue; }
        const e = b.t * b.t * (1.6 - .6 * b.t), a = b.a + b.t * 5, sp = Math.sin(Math.PI * Math.min(1, b.t * 1.02)) * b.r, k = Math.cbrt(b.vol) * .31 * Math.min(1, b.t * 7 + .3) * (1 - .45 * smooth(.85, 1, b.t)), wb = Math.sin(t * 11 + b.w) * .16;
        obj.position.set(LIP.x + (this.land.x - LIP.x) * e + Math.cos(a) * sp, LIP.y + (sy - LIP.y) * e + Math.sin(Math.PI * b.t) * .24 + Math.sin(a * 1.3) * sp * .4, LIP.z * (1 - e) + Math.sin(a) * sp); obj.scale.set(k * (1 + wb), k * (1 - wb), k * (1 + wb * .5)); obj.rotation.set(a, b.w, 0); obj.updateMatrix(); this.blobM.setMatrixAt(i, obj.matrix); }
    }
    this.blobM.visible = v.blobs; this.blobM.instanceMatrix.needsUpdate = true;
    // ---- あふれ ----
    if (s.over) {
      this.spill += dt; milkU.uOver.value = smooth(0, .15, this.spill); v.flood.update(this.spill);
      const sp = this.spill, surge = 1 - smooth(.5, 1.3, sp), fall = !s.puddle; if (sp - dt <= 0) this.sv += .16;      // 溢れた反動で液面がゆれる
      this.ovA = (this.ovA || 0) + dt * (12 + 190 * surge); while (this.ovA > 1) { this.ovA--; const a = R() * 6.283, [ox, oz] = v.outline(a); _p.set(gx + ox * surf.r, gy + v.rimY + .02, oz * surf.r); this.splash(_p, 1, s.zeroG ? 2 : 1.5, .7, .8); }
      // 筋の先からは、細長いしずくが続けて落ちる。机や水面に届いた所では小さく跳ねる
      this.ovB = (this.ovB || 0) + dt * (70 + 170 * surge); while (this.ovB > 1) { this.ovB--; const k = v.flood.tip(sp, _p, fall); if (!k) continue; _p.x += gx; _p.y += gy; if (s.zeroG) { if (R() < .3) this.splash(_p, 1, .5, .4, 1); } else if (fall || k === 1) { if (fall || R() < .3) this.drip(_p, .5 + R() * .5, .009 + R() * .008); } else if (R() < .35) this.splash(_p, 1, .8, 1, .6); }
      const pt = Math.max(0, sp - .28); this.puddle.visible = !!s.puddle && pt > 0; const pr = (s.water ? .6 : .36) + (s.water ? .5 : .82) * (1 - Math.exp(-pt * 1.5)), wb = .02 * Math.sin(t * 9) * Math.exp(-pt); this.puddle.scale.set(pr * v.sx * (1 + wb), .013, Math.min(pr * v.sz * (1 - wb), s.water ? 9 : .6)); this.puddle.position.set(gx, s.water ? .004 : .002, 0);
    }
    return got;
  }
  // 壺の口の内側から始まり、注ぎ口で帯になって落ち、細くなりながらねじれる
  buildStream(t, T, s) {
    const P = this.sp, N = this.sn, F = this.sf, x0 = LIP.x, y0 = LIP.y, vx = (this.land.x - x0) / T, w = Math.sqrt(Math.max(.05, this.w)), cut = this.tail > 0;
    for (let q0 = 0; q0 < NI + SEG + 1; q0++) {
      const i = Math.max(0, q0 - NI), inn = q0 < NI ? q0 / NI : 1, u = this.tail + (this.head - this.tail) * (i / SEG), k = u / T, wind = (s.wind || 0) * .16, n = Math.sin(k * 7 - t * 9) * .004 * k;
      const up = (1 - inn) * .15, x = x0 + vx * u + wind * Math.sin(Math.PI * k) + n - up * .12, y = y0 - .5 * G * u * u + up, z = (LIP.z + .1) * (1 - k) + Math.cos(k * 6 - t * 8) * .004 * k;   // 人物の板に裏半分が埋まらないよう少し手前
      const near = smooth(0, .3, k), dz = -LIP.z / T * near, dx = (vx + wind * Math.PI / T * Math.cos(Math.PI * k)) * near, dy = -G * u - .6 * (1 - near) - .02, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, L = Math.hypot(l, dz), bx = ny * dz / L, by = -nx * dz / L, bz = -l / L;
      let r = .074 * w * Math.pow(1 + 2.6 * k, -.6) * (1 + .05 * Math.sin(k * 15 - t * 24) * k);
      if (cut) r *= Math.min(1, i / SEG * 7) * (q0 < NI ? 0 : 1);
      if (this.head < T) r *= Math.min(1, Math.sqrt(Math.max(0, 1 - i / SEG)) * 1.3); else r *= 1 + 1.3 * smooth(.95, 1, k);
      const tw = .3 * Math.cos(k * 11 + .5) * Math.exp(-k * 1.6), lip = Math.exp(-k * 14), ra = r * (1 + tw + .55 * lip + (1 - inn) * .6) * Math.sqrt(1 - .9 * (1 - inn) ** 3), rb = r * (1 - tw) * (1 - .45 * lip);
      for (let j = 0; j < RAD; j++) { const a = j / RAD * 6.2832, c = Math.cos(a), q = Math.sin(a), o = (q0 * RAD + j) * 3, nc = c / ra, nq = q / rb, nl = Math.hypot(nc, nq) || 1, C = r > 1e-5 ? nc / nl : c, Q = r > 1e-5 ? nq / nl : q;
        P[o] = x + nx * c * ra + bx * q * rb; P[o + 1] = y + ny * c * ra + by * q * rb; P[o + 2] = z + bz * q * rb; N[o] = nx * C + bx * Q; N[o + 1] = ny * C + by * Q; N[o + 2] = bz * Q; F[o] = u; F[o + 1] = a; F[o + 2] = inn; }
    }
    for (const n of ['position', 'normal', 'fl']) this.sg.attributes[n].needsUpdate = true;
  }
  buildDisc(t, surf, s) {
    const P = this.dp, lx = this.land.x - this.v.group.position.x, A = this.rip;
    const dome = (.05 - .02 * smooth(.5, 1.6, this.spill)) * smooth(.93, 1, s.fill) + (s.thrill || 0) * .02 * Math.sin(t * 40);
    const h = (x, z, rho) => { const d = Math.hypot(x - lx, z); return surf.y + A * (.017 * Math.sin(d * 34 - t * 21) * Math.exp(-d * 3.2) - .03 * Math.exp(-d * d * 260)) + .0025 * Math.sin(x * 7 + t * 2) + this.slosh * x + dome * (1 - rho ** 5) + milkU.uOver.value * (.011 + .004 * Math.sin(d * 21 - t * 17) * Math.exp(-this.spill * .8)); };
    P[0] = 0; P[1] = h(0, 0, 0); P[2] = 0;
    for (let i = 0; i < NR; i++) { const rho = (i + 1) / NR; for (let j = 0; j < NT; j++) { const [ox, oz] = this.v.outline(j / NT * 6.28319), x = ox * surf.r * rho, z = oz * surf.r * rho, o = (1 + i * NT + j) * 3; P[o] = x; P[o + 1] = h(x, z, rho); P[o + 2] = z; } }
    this.dg.attributes.position.needsUpdate = true; this.dg.computeVertexNormals();
  }
}
const _p = new THREE.Vector3();
