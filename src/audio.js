// すべて Web Audio API で合成。songs を書き換えれば曲を調整できる
const hz = m => 440 * 2 ** ((m - 69) / 12);

// chords: 1小節ごとの和音（低い順の MIDI 番号）／arp: 16分の和音インデックス／lead: [拍, 音, 長さ]
const songs = {
  kitchen: { // バロック調：チェンバロの分散和音
    bpm: 84, beats: 4, voice: 'harpsi', arp: [0, 2, 3, 4, 2, 3, 4, 3, 1, 2, 3, 4, 2, 3, 4, 3], arpVol: .085, bass: [0, 2], bassVol: .16, pad: .012,
    chords: [[43, 50, 59, 62, 67], [42, 50, 57, 62, 66], [40, 52, 59, 64, 67], [38, 50, 59, 62, 66], [36, 48, 60, 64, 67], [35, 50, 59, 62, 67], [45, 52, 60, 64, 69], [38, 50, 57, 62, 66]],
    lead: [[[0, 74, 1.5], [1.5, 76, .5], [2, 74, 2]], [[0, 72, 1], [1, 71, .5], [1.5, 69, 2.5]], [[0, 71, 1.5], [1.5, 72, .5], [2, 71, 1], [3, 67, 1]], [[0, 69, 1.5], [1.5, 67, .5], [2, 66, 2]], [[0, 67, 1], [1, 72, 1], [2, 71, 1], [3, 69, 1]], [[0, 71, 1.5], [1.5, 69, .5], [2, 67, 2]], [[0, 69, 1], [1, 71, .5], [1.5, 72, 1.5], [3, 69, 1]], [[0, 71, .5], [.5, 69, .5], [1, 67, .5], [1.5, 66, .5], [2, 69, 2]]], leadVoice: 'flute', leadVol: .045,
  },
  canal: { // 開放的な3拍子
    bpm: 168, beats: 3, voice: 'pluck', arp: [null, null, null, null, 2, null, 3, null, 2, null, 4, null], arpVol: .075, bass: [0], bassVol: .22, pad: .018,
    chords: [[38, 50, 57, 62, 66], [38, 50, 57, 62, 66], [43, 50, 59, 62, 67], [43, 50, 59, 62, 67], [40, 52, 59, 64, 67], [45, 52, 57, 61, 67], [38, 50, 57, 62, 66], [45, 52, 57, 61, 64]],
    lead: [[[0, 78, 2], [2, 81, 1]], [[0, 86, 2], [2, 85, 1]], [[0, 83, 2], [2, 81, 1]], [[0, 79, 3]], [[0, 76, 1], [1, 79, 1], [2, 83, 1]], [[0, 81, 2], [2, 79, 1]], [[0, 78, 1], [1, 81, 1], [2, 78, 1]], [[0, 76, 3]]], leadVoice: 'reed', leadVol: .04,
  },
  clouds: { // 浮遊感
    bpm: 72, beats: 4, voice: 'bell', arp: [1, null, 3, null, 4, null, 2, null, 3, null, 4, null, 2, null, 3, null], arpVol: .06, bass: [0], bassVol: .16, pad: .05,
    chords: [[41, 53, 60, 64, 71], [43, 55, 62, 67, 71], [40, 52, 59, 67, 74], [45, 52, 60, 64, 71], [41, 53, 60, 69, 76], [38, 53, 60, 65, 69], [43, 55, 60, 65, 74], [43, 55, 59, 65, 74]],
    lead: [[[0, 83, 3]], [[1, 79, 2.5]], [[0, 78 + 1, 1.5], [2, 83, 2]], [[0, 84, 3]], [[0, 88, 2], [2, 86, 2]], [[0, 84, 3]], [[0, 81, 2], [2, 79, 2]], [[0, 74, 4]]], leadVoice: 'flute', leadVol: .042,
  },
  space: { // 壮大・神秘的：オルガンとコーラス
    bpm: 66, beats: 4, voice: 'bell', arp: [1, 2, 3, 4, 3, 2, 3, 4, 1, 2, 3, 4, 3, 2, 3, 4], arpVol: .036, bass: [0], bassVol: .3, pad: .1, organ: true,
    chords: [[36, 48, 60, 63, 67], [32, 44, 60, 63, 68], [39, 51, 58, 63, 67], [34, 46, 58, 62, 65], [29, 41, 60, 65, 68], [36, 48, 60, 63, 67], [38, 50, 57, 62, 65], [31, 43, 59, 62, 67]],
    lead: [[[0, 79, 4]], [[0, 80, 3], [3, 79, 1]], [[0, 75, 4]], [[0, 77, 2], [2, 74, 2]], [[0, 80, 4]], [[0, 79, 2], [2, 75, 2]], [[0, 77, 4]], [[0, 74, 2], [2, 71, 2]]], leadVoice: 'reed', leadVol: .03,
  },
};

export class Sound {
  constructor() { this.muted = false; try { this.muted = localStorage.getItem('melkmeid.mute') === '1'; } catch { } }
  unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : .9; const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; this.master.connect(comp).connect(c.destination);
    this.bgm = c.createGain(); this.sfx = c.createGain(); this.bgm.connect(this.master); this.sfx.connect(this.master);
    const len = c.sampleRate * 2.6, ir = c.createBuffer(2, len, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .32; this.rev.connect(rg).connect(this.master);
    this.bgm.connect(this.rev); this.sfx.connect(this.rev);
    const nb = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    // 注ぐ音：ノイズを、満ちるほど上がる共鳴に通す
    const n = c.createBufferSource(); n.buffer = nb; n.loop = true; const g = this.pourG = c.createGain(); g.gain.value = 0;
    const bp = (f, q, v) => { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const a = c.createGain(); a.gain.value = v; n.connect(b).connect(a).connect(g); return b; };
    this.f1 = bp(300, 9, 1.5); this.f2 = bp(600, 12, 1); this.f3 = bp(2200, .8, .1); g.connect(this.sfx); n.start();
    const o = this.tenseO = c.createOscillator(); o.type = 'sine'; this.tenseG = c.createGain(); this.tenseG.gain.value = 0; o.connect(this.tenseG).connect(this.sfx); o.start();
    this.timer = setInterval(() => this.tick(), 40); if (this.want) this.play(this.want);
    document.addEventListener('visibilitychange', () => document.hidden ? c.suspend() : c.resume());
  }
  setMuted(m) { this.muted = m; try { localStorage.setItem('melkmeid.mute', m ? '1' : '0'); } catch { } if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : .9, this.ctx.currentTime, .03); }
  play(id) { this.want = id; if (!this.ctx || this.id === id) return; this.id = id; const t = this.ctx.currentTime; this.song = songs[id]; this.step = 0; this.next = t + .35; this.bgm.gain.cancelScheduledValues(t); this.bgm.gain.setTargetAtTime(0, t, .07); this.bgm.gain.setTargetAtTime(1, t + .33, .1); }
  duck(k) { if (this.ctx) this.bgm.gain.setTargetAtTime(k, this.ctx.currentTime, .08); }
  tick() {
    const s = this.song, c = this.ctx; if (!s || c.state !== 'running') return;
    if (this.next < c.currentTime - .3) this.next = c.currentTime + .05;
    const q = 60 / s.bpm / 4, per = s.beats * 4;
    while (this.next < c.currentTime + .16) {
      const st = this.step % per, bar = Math.floor(this.step / per), ch = s.chords[bar % s.chords.length], t = this.next, a = s.arp[st];
      if (a != null) this.note(s.voice, ch[a] + (s.voice === 'bell' ? 12 : 0), t, q * 2, s.arpVol * (st % 4 ? .8 : 1));
      if (st % 4 === 0 && s.bass.includes(st / 4)) this.note(s.organ ? 'organ' : 'bass', ch[st ? 1 : 0], t, q * (s.organ ? per : 7), s.bassVol);
      if (st === 0) for (const n of ch.slice(1)) this.note('pad', n, t, q * per * 1.05, s.pad);
      if (bar >= (s.voice === 'harpsi' ? 0 : 1)) for (const [b, n, l] of s.lead[bar % s.lead.length]) if (Math.round(b * 4) === st) this.note(s.leadVoice, n, t, l * q * 4 * .95, s.leadVol);
      this.step++; this.next += q;
    }
  }
  note(v, m, t, d, vol, out = this.bgm) {
    const c = this.ctx, g = c.createGain(), f = hz(m); let list, end = t + d + .1; const G = g.gain; G.setValueAtTime(0, t);
    const osc = (type, k, w = 1, det = 0) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f * k; o.detune.value = det; const x = c.createGain(); x.gain.value = w; o.connect(x); o.start(t); o.stop(end); return [o, x]; };
    let filt = null; const lp = (a, b, q = 1) => { filt = c.createBiquadFilter(); filt.type = 'lowpass'; filt.Q.value = q; filt.frequency.setValueAtTime(a, t); filt.frequency.exponentialRampToValueAtTime(b, t + Math.min(d, 1.2) + .05); };
    if (v === 'harpsi') { end = t + 1.3; list = [osc('sawtooth', 1, .6), osc('square', 2, .25), osc('sawtooth', 4, .1)]; lp(5200, 900); G.linearRampToValueAtTime(vol, t + .003); G.exponentialRampToValueAtTime(.0004, t + 1.2); }
    else if (v === 'pluck') { end = t + .7; list = [osc('triangle', 1), osc('sawtooth', 2, .15)]; lp(3200, 500); G.linearRampToValueAtTime(vol * 1.4, t + .004); G.exponentialRampToValueAtTime(.0004, t + .6); }
    else if (v === 'bell') { end = t + 2.4; list = [osc('sine', 1), osc('sine', 2.76, .22), osc('sine', 5.4, .07)]; G.linearRampToValueAtTime(vol, t + .004); G.exponentialRampToValueAtTime(.0003, t + 2.3); }
    else if (v === 'bass') { list = [osc('triangle', 1), osc('sine', 2, .3)]; G.linearRampToValueAtTime(vol, t + .015); G.exponentialRampToValueAtTime(.001, t + d); }
    else if (v === 'flute') { list = [osc('sine', 1), osc('triangle', 2, .15), osc('sine', 3, .06)]; const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5; lg.gain.value = f * .006; l.connect(lg).connect(list[0][0].frequency); l.start(t); l.stop(end); G.linearRampToValueAtTime(vol, t + .07); G.setValueAtTime(vol, t + Math.max(.08, d - .1)); G.linearRampToValueAtTime(0, t + d + .06); }
    else if (v === 'reed') { list = [osc('sawtooth', 1, .5, -7), osc('sawtooth', 1, .5, 7), osc('square', 1, .2)]; lp(2400, 1700); G.linearRampToValueAtTime(vol, t + .05); G.setValueAtTime(vol, t + Math.max(.06, d - .08)); G.linearRampToValueAtTime(0, t + d + .06); }
    else if (v === 'organ') { end = t + d + .5; list = [osc('sine', 1), osc('sine', 2, .5), osc('sine', 3, .2), osc('triangle', 4, .12)]; G.linearRampToValueAtTime(vol, t + .2); G.setValueAtTime(vol, t + d - .1); G.linearRampToValueAtTime(0, t + d + .4); }
    else { end = t + d + .6; list = [osc('sawtooth', 1, .5, -9), osc('sawtooth', 1, .5, 8)]; lp(700, 900); G.linearRampToValueAtTime(vol, t + d * .35); G.setValueAtTime(vol, t + d * .8); G.linearRampToValueAtTime(0, t + d + .5); }
    for (const [, x] of list) x.connect(filt || g); if (filt) filt.connect(g); g.connect(out); list[0][0].onended = () => g.disconnect();
  }
  // 毎フレーム：流量と充填率から音程を更新
  pour(flow, fill, dt) {
    if (!this.ctx) return; const t = this.ctx.currentTime, k = Math.min(1, fill), S = (p, v, s = .03) => p.setTargetAtTime(v, t, s);
    S(this.pourG.gain, flow * .62, flow > .1 ? .04 : .025); const f = 260 * 2 ** (k * 2.1); S(this.f1.frequency, f * (1 + Math.random() * .05)); S(this.f2.frequency, f * 2.02); S(this.f3.frequency, 1800 + k * 2600);
    const near = Math.max(0, (k - .72) / .28); S(this.tenseO.frequency, 500 * 2 ** (k * 1.3)); S(this.tenseG.gain, flow > .1 ? near * near * .055 * (.65 + .35 * Math.sin(t * 50)) : 0, .02);
    this.blip = (this.blip || 0) - dt; if (flow > .3 && this.blip < 0) { this.blip = .03 + Math.random() * .08; const o = this.ctx.createOscillator(), g = this.ctx.createGain(), q = f * (1.6 + Math.random() * 1.6); o.frequency.setValueAtTime(q, t); o.frequency.exponentialRampToValueAtTime(q * 1.5, t + .05); g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.0005, t + .06); o.connect(g).connect(this.sfx); o.start(t); o.stop(t + .07); }
  }
  hush(len, f0, f1, vol) { const c = this.ctx, t = c.currentTime, n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.noise; n.loop = true; b.type = 'lowpass'; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .04); g.gain.exponentialRampToValueAtTime(.0005, t + len); n.connect(b).connect(g).connect(this.sfx); n.start(t); n.stop(t + len + .05); }
  thump(f, vol, len = .5) { const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .3, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0005, t + len); o.connect(g).connect(this.sfx); o.start(t); o.stop(t + len + .05); }
  hit(kind) {
    if (!this.ctx) return; const t = this.ctx.currentTime + .01, N = (v, m, dt, d, vol) => this.note(v, m, t + dt, d, vol, this.sfx);
    if (kind === 'GOD' || kind === 'PERFECT') { this.thump(150, .8, .6); this.hush(.5, 9000, 900, .22); const u = kind === 'GOD' ? [67, 71, 74, 79, 83, 86, 91, 95, 98] : [67, 71, 74, 79, 83, 86]; u.forEach((m, i) => N('bell', m, i * .05, 1, .15)); for (const m of [55, 62, 67, 71, 74]) N('reed', m, .02, kind === 'GOD' ? 1.5 : .9, .04); }
    else if (kind === 'GREAT') { [71, 74, 79].forEach((m, i) => N('bell', m, i * .08, .8, .14)); this.thump(110, .35, .3); }
    else if (kind === 'GOOD') { N('pluck', 67, 0, .4, .16); N('pluck', 64, .14, .5, .14); }
    else if (kind === 'OVER') { this.hush(2.2, 5200, 160, .75); this.thump(95, .9, 1.1); [64, 60, 57, 51].forEach((m, i) => N('reed', m, i * .13, .2, .055)); }
    else if (kind === 'whoosh') this.hush(.7, 700, 3500, .16);
    else if (kind === 'end') [55, 59, 62, 67, 71, 74, 79].forEach((m, i) => N('harpsi', m, i * .07, 1, .09));
  }
}
