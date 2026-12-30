import * as THREE from 'three';
import { RULES, judge, clamp, lerp, smooth, damp } from './config.js';
import { STAGES } from './stages/index.js';
import { vessels } from './vessels.js';
import { milkU } from './milkskin.js';
// 進行管理：title → dive → intro → ready → pour → settle → judged → wipe → … → result

export class Game {
  constructor(d) { Object.assign(this, d); this.t = 0; this.state = ''; this.hold = false; this.tilt = 0; this.fill = 0; this.ts = 1; this.stop = 0; this.hinted = false; this.cache = {}; this.wipe = null; }
  // ---- 画面 ----
  showEnv(name) { this.env = this.envs[name]; for (const k in this.envs) this.envs[k].group.visible = k === name; this.s3d.setMood(this.env.mood); this.maid.group.visible = name !== 'gallery'; this.maid.light(...(this.env.maid || [])); if (name === 'gallery') { this.env.live(this.state === 'result'); this.fx.life = 0; this.vessel && (this.vessel.group.visible = false); this.milk.reset(); this.vessel = null; } }
  galleryCam(snap) {
    const s = this.s3d; s.lens(40); const land = s.aspect >= 1, pw = 2.6; let d, x, y;
    if (land) { d = 2.6 / .64 / .728; x = -.21 * d * .728 * s.aspect; y = .1; } else { d = Math.max(pw / .8 / s.aspect, 2.7 / .46) / .728; x = 0; y = .1 - (this.state === 'result' ? .245 : .17) * d * .728; }   // 結果では壺が得点に隠れないよう少し上に飾る
    s.goalPos.set(x, y, d); s.goalLook.set(x, y, 0); if (snap) { s.camPos.copy(s.goalPos); s.camLook.copy(s.goalLook); }
  }
  toTitle() { this.set('title'); this.showEnv('gallery'); this.galleryCam(true); this.ui.title(true); this.sound.play('kitchen'); }
  set(s) { this.state = s; this.st = 0; }
  start() {
    if (this.state !== 'title' && this.state !== 'result') return;
    this.sound.unlock(); this.sound.hit('whoosh'); this.ui.title(false); this.ui.hideResult(); this.total = 0; this.rows = []; this.ui.score(0, true); this.si = 0; this.vi = 0; this.set('dive');
    this.from = this.s3d.camPos.clone(); this.fromL = this.s3d.camLook.clone();
  }
  loadStage() {
    const S = this.stage = STAGES[this.si]; this.showEnv(S.id); this.loadVessel(true); this.env.enter?.(this.s3d, this.vi); this.ui.hud(true); this.ui.stage(S); this.ui.card(S); this.sound.play(S.song); this.pours = [];
  }
  loadVessel(card) {
    if (this.vessel) this.vessel.group.visible = false;
    const id = this.stage.vessels[this.vi], v = this.vessel = this.cache[id] ??= vessels[id](); if (!v.group.parent) this.s3d.scene.add(v.group);
    v.group.visible = true; v.group.position.set(0, 0, 0); v.group.rotation.set(0, 0, 0); this.milk.setVessel(v); this.fill = 0; this.tilt = 0; this.over = false; this.zoom = 0; this.acc = 0; this.ui.clear(); this.s3d.framePour(0, v.rimY, this.env.frame, true); this.set('intro'); this.introT = card ? 1.15 : .25;
  }
  doWipe(mid, slow) { this.wipe = { t: 0, mid, d: slow ? .95 : .5 }; if (!slow) this.sound.hit('whoosh'); }
  next() {
    this.set('wait');
    if (this.vi + 1 < this.stage.vessels.length) return this.doWipe(() => { this.vi++; this.loadVessel(false); }, this.over);
    this.pours.forEach((p, vi) => this.rows.push({ si: this.si, vi, kind: p.kind, pts: p.pts }));   // 結果には1回ごとの判定をそのまま載せる
    if (this.si + 1 < STAGES.length) this.doWipe(() => { this.si++; this.vi = 0; this.loadStage(); }, this.over);
    else this.doWipe(() => this.finish(), true);
  }
  finish() { this.set('result'); this.total = Math.max(0, this.total); this.ui.hud(false); this.ui.clear(); this.showEnv('gallery'); this.galleryCam(true); this.ui.result(this.total, this.rows); this.sound.play('kitchen'); this.sound.duck(1); this.sound.hit('end'); }
  // ---- 入力 ----
  press() { this.sound.unlock(); if (this.state === 'judged' && this.st > 1) return this.next(); if (this.state === 'ready' || (this.state === 'intro' && this.st > this.introT * .6)) { this.hold = true; this.ui.clear(); this.ui.hint(false); this.hinted = true; if (this.state === 'ready') this.set('pour'); } }
  release() { this.hold = false; }
  // ---- 判定 ----
  verdict() {
    const { kind, ratio } = judge(this.fill), pts = Math.round(ratio * RULES.stageMax / this.stage.vessels.length), v = this.vessel, s = this.s3d;
    this.set('judged'); this.kind = kind; this.total += pts; this.pours.push({ kind, pts, fill: this.fill }); this.ui.verdict(kind, this.fill, pts); this.ui.score(this.total); this.sound.hit(kind); this.sound.duck(kind === 'OVER' ? .25 : .5);
    const gx = v.group.position.x, y = v.group.position.y + v.rimY;
    if (kind === 'GOD' || kind === 'PERFECT') { const g = kind === 'GOD'; this.stop = g ? .26 : .17; s.flash = g ? .95 : .7; s.bump(g ? .13 : .085); this.fx.burst(gx, y, 0, g ? 1 : .75); this.milk.splash(_v.set(gx, y, 0), g ? 60 : 36, 3, 1.3, 1.3); this.thrill = 1; buzz(g ? [30, 30, 80] : 40); }
    else if (kind === 'GREAT') { this.stop = .07; s.flash = .22; s.bump(.03); this.fx.burst(gx, y, 0, .35); }
    else if (kind === 'OVER') { this.stop = .06; this.over = true; this.gush = this.tilt > .5; s.bump(.12); buzz([60, 40, 160]); }
  }
  // ---- 毎フレーム ----
  update(raw) {
    raw = Math.min(raw, .05); if (this.stop > 0) { this.stop -= raw; this.ts = .02; } else this.ts = damp(this.ts, 1, 9, raw);
    const dt = raw * this.ts, s = this.s3d; this.t += dt; this.st += raw; const t = this.t, v = this.vessel;
    if (this.wipe) { const w = this.wipe, u = s.post.uniforms.uWipe.value; w.t += raw; if (w.t < w.d) u.set(0, (w.t / w.d) ** (w.d > .6 ? 1.5 : .8)); else { if (w.mid) { const m = w.mid; w.mid = null; this.over = false; m(); } const k = (w.t - w.d) / .55; u.set(1 - (1 - Math.min(1, k)) ** 2, 1); if (k >= 1) { u.set(0, 0); this.wipe = null; } } }

    if (this.state === 'title' || this.state === 'result') this.galleryCam(false);
    if (this.state === 'dive') { const k = clamp(this.st / 1.15), e = k * k * k; s.goalPos.set(lerp(this.from.x, .05, e), lerp(this.from.y, .1, e), lerp(this.from.z, .25, e)); s.goalLook.set(s.goalPos.x, s.goalPos.y, 0); s.camPos.copy(s.goalPos); s.camLook.copy(s.goalLook); s.flash = smooth(.72, 1, k); if (k >= 1) { this.loadStage(); s.flash = 1; } }

    let flow = 0, wind = 0;
    if (v) {
      wind = v.wind ? (Math.sin(t * .95) * .6 + Math.sin(t * 2.3 + 1) * .4) * v.wind : 0;
      v.group.position.x = wind * .15; v.group.rotation.z = wind * .02;
      v.group.position.y = this.env.water ? Math.sin(t * 1.1) * .009 : this.env.zeroG ? Math.sin(t * .8) * .015 : v.wind ? Math.sin(t * 1.1) * .014 : 0;
      if (this.state === 'intro' && this.st > this.introT) { if (this.hold) this.set('pour'); else { this.set('ready'); this.ui.hint(!this.hinted); } }
      const tip = (this.state === 'pour' && this.hold) || (this.over && this.gush && this.state === 'judged' && this.st < .75);   // 溢れても少しのあいだ注ぎ続ける
      this.tilt = clamp(this.tilt + dt * (tip ? 1 / .24 : -1 / .16)); flow = smooth(.5, 1, this.tilt);
      let rate = v.rate * (1.18 - .3 * this.fill) * flow * (1 + v.surge * Math.sin(t * 2.4)) * (1 - .22 * Math.min(1, Math.abs(wind)));
      if (v.blobs) { this.acc += rate * dt; if (this.acc > .016 || (this.acc > 0 && flow < .01)) { this.milk.emit(this.acc); this.acc = 0; } }
      else if (this.milk.landed) this.fill += rate * dt;
      if (this.state === 'pour') {
        if (this.fill > 1 && !this.over) { this.fill = Math.max(this.fill, 1.001); this.hold = false; this.verdict(); }
        else if (!this.hold && flow < .01 && !this.milk.airborne && this.acc === 0) { if (this.fill < RULES.minFill) { this.set('ready'); if (this.fill > .01) this.ui.soft('まだ入る'); } else this.verdict(); }
      }
      if (this.state === 'judged' && this.st > (this.over ? 2.2 : this.kind === 'GOD' ? 2.6 : 2.0)) { this.sound.duck(1); this.next(); }
      this.thrill = damp(this.thrill || 0, 0, 3, dt);
      const air = this.milk.inflight; const inn = this.state === 'intro' ? 0 : lerp(.1, 1, clamp(this.fill) ** 1.25); this.zoom = damp(this.zoom, this.state === 'judged' ? (this.over ? .5 : .82) : inn, this.over ? 5 : 2.6, dt); s.framePour(this.zoom, v.rimY, this.env.frame, false);
      const got = this.milk.update(dt, t, { flow, fill: this.fill, wind, zeroG: this.env.zeroG, over: this.over, puddle: this.env.hasPuddle, water: this.env.water, thrill: this.thrill }) || 0; this.fill += got;
      const near = smooth(.8, 1, this.fill); v.ring.visible = !this.over; v.ring.material.color.set('#ffc34d').multiplyScalar(1.25 + .45 * Math.sin(t * lerp(3, 20, near))); this.maid.pose(this.tilt, t, this.over ? 1 : near * (this.state === 'pour' ? 1 : 0));
      this.ui.tick(raw, this.fill, air);
      this.sound.pour(v.blobs ? flow : this.milk.landed ? flow : 0, this.fill, raw);
    }
    this.env?.update(dt, t, { flow, fill: clamp(this.fill), wind, round: this.vi || 0, panic: this.over ? 1 : 0, s3d: s, maid: this.maid });
    const kc = s.key.color, km = Math.max(kc.r, kc.g, kc.b) || 1; milkU.uMTint.value.setRGB(kc.r / km, kc.g / km, kc.b / km).lerp(_w, .68); milkU.uWin.value = this.env === this.envs.kitchen ? 1 : 0;   // 場面の光の色を牛乳にも
    s.still = this.state === 'result'; this.fx.update(dt); s.update(dt, raw);
  }
}
const _w = new THREE.Color(1, 1, 1); const _v = new THREE.Vector3();
const buzz = p => { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(p); };
