import * as THREE from 'three';
import { canvas, toTexture } from './textures.js';
import { art } from './layers.js';
// 器と牛乳の「絵肌」。原画の布や壁から絵具の凹凸・ひびを写し取り、器の表面に直接貼る。
// 画面に貼りつく油絵フィルタは通さないので、カメラが動いても輪郭や模様が揺れない。

export const PATCH = { bodice: [985, 790, 170, 200], wall: [1500, 420, 300, 300], cap: [1130, 345, 110, 90], wood: [1515, 1868, 95, 72] };

// 原画の一部から大きな明暗を取り除き、絵具の質感だけを残して hex の色で塗り直す
export function skinCanvas(rect, hex, { gain = 1, tone = 0.35, size = 512 } = {}) {
  const n = size / 2, im = art.painting.image, k = im.width / 1920, [x, y, w, h] = rect.map(v => v * k);
  const read = c => c.getContext('2d').getImageData(0, 0, n, n).data;
  const a = canvas(n, n, g => g.drawImage(im, x, y, w, h, 0, 0, n, n)), tiny = canvas(7, 7, g => g.drawImage(a, 0, 0, 7, 7));
  const b = canvas(n, n, g => { g.imageSmoothingQuality = 'high'; g.drawImage(tiny, 0, 0, n, n); }), A = read(a), B = read(b), c = new THREE.Color(hex).convertLinearToSRGB(), base = [c.r * 255, c.g * 255, c.b * 255];
  let avg = 0; for (let i = 0; i < B.length; i += 4) avg += B[i] + B[i + 1] + B[i + 2]; avg /= B.length / 4;
  const one = canvas(n, n, g => {
    const o = g.createImageData(n, n);
    for (let i = 0; i < A.length; i += 4) {
      const sb = B[i] + B[i + 1] + B[i + 2] + 6, l = Math.min(1.4, Math.max(.68, (A[i] + A[i + 1] + A[i + 2] + 6) / sb)), t = 1 + (sb / avg - 1) * tone;
      for (let j = 0; j < 3; j++) { const r = Math.min(1.4, Math.max(.68, (A[i + j] + 2) / (B[i + j] + 2))); o.data[i + j] = base[j] * t * (1 + (l * .65 + r * .35 - 1) * gain); } o.data[i + 3] = 255;
    } g.putImageData(o, 0, 0);
  });
  return canvas(size, size, g => { g.imageSmoothingQuality = 'high'; g.drawImage(seamless(one, Math.round(n * .3)), 0, 0, size, size); });
}
// 端どうしを溶かし合わせて継ぎ目のない模様にする（鏡写しにすると虫のような左右対称の柄が出るため）
function seamless(c, b) {
  for (const h of [true, false]) {
    const W = h ? c.width - b : c.width, H = h ? c.height : c.height - b, src = c;
    c = canvas(W, H, g => {
      g.drawImage(src, 0, 0);
      const strip = canvas(h ? b : W, h ? H : b, q => { q.drawImage(src, h ? -W : 0, h ? 0 : -H); const f = h ? q.createLinearGradient(0, 0, b, 0) : q.createLinearGradient(0, 0, 0, b); f.addColorStop(0, '#000'); f.addColorStop(1, 'transparent'); q.globalCompositeOperation = 'destination-in'; q.fillStyle = f; q.fillRect(0, 0, W, H); });
      g.drawImage(strip, 0, 0);
    });
  } return c;
}
export function skin(rect, hex, { repeat = [2, 1], extra, ...o } = {}) {
  const c = skinCanvas(rect, hex, o); extra?.(c.getContext('2d'), c.width, c.height); const t = toTexture(c, repeat); t.anisotropy = 8; return t;
}

// 場面ごとの露出（scene.js が更新）
export const gradeU = { uGE: { value: 1 }, uGT: { value: new THREE.Color(1, 1, 1) } };

// 材質の最後に原画に合わせた色調整をかけ、α=0（後段フィルタの対象外）で出力する。
// bake：光の当たり方に絵具そのものの色を混ぜ、CG らしい強い陰影を和らげる
export function painted(m, bake = 0.3) {
  if (m.userData.painted) return m; const grain = m.userData.grain || 0; m.userData.painted = true; m.fog = false;
  const prev = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') ? m.onBeforeCompile : null;
  m.onBeforeCompile = (s, r) => {
    prev?.(s, r); Object.assign(s.uniforms, gradeU);
    if (grain) { s.uniforms.uGr = { value: art.detail }; s.vertexShader = 'varying vec3 vOb;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvOb=position;'); }
    s.fragmentShader = `${grain ? 'varying vec3 vOb;uniform sampler2D uGr;' : ''}uniform float uGE;uniform vec3 uGT;
      vec3 vGrade(vec3 c){c*=uGE;c/=1.+c*.18;c*=uGT;c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);c=pow(c,vec3(1./2.2));
        float L=dot(c,vec3(.3,.59,.11));c=mix(c,mix(vec3(.075,.06,.05),vec3(1.05,1.,.9),L)*(.6+.4*c/max(L,.05)),.22);return pow(clamp(c,0.,1.),vec3(2.2));}
      ` + s.fragmentShader.replace('#include <opaque_fragment>', `${bake && !m.isMeshBasicMaterial ? `outgoingLight=mix(outgoingLight,diffuseColor.rgb*1.05,${bake.toFixed(2)});` : ''}\n#include <opaque_fragment>`)
        .replace(/\}\s*$/, `gl_FragColor=vec4(vGrade(gl_FragColor.rgb)${grain ? `*mix(1.,2.*texture2D(uGr,vOb.xz*vec2(.55,.8)).r,${grain.toFixed(2)})` : ''},0.);}`);
  };
  m.customProgramCacheKey = () => `painted${bake}_${grain}${prev ? prev.toString().length : ''}`; return m;
}
export const paintAll = (root, bake) => root.traverse(o => { if (o.material && !o.material.isShaderMaterial) painted(o.material, bake); });

// 1面の鉢：外側は原画の鉢の釉薬を正面にそのまま写し、内側は素焼き
export function bowlSkin() {
  const clay = skinCanvas(PATCH.bodice, '#bd7048', { gain: .8 }), dark = skinCanvas(PATCH.bodice, '#46281d', { gain: .7 }), im = art.painting.image, k = im.width / 1920;
  const t = toTexture(canvas(1024, 512, (g, w, h) => {
    for (let i = 0; i < 2; i++) { g.drawImage(clay, i * 512, 0, 512, h * .5); g.drawImage(dark, i * 512, h * .5, 512, h * .5); }
    const m = canvas(w, 256, q => {
      for (let x = 0; x < w; x++) { const s = Math.sin((x / w - .5) * Math.PI * 2) * .5 + .5; q.drawImage(im, (562 + s * 216) * k, 1349 * k, 1.2 * k, 74 * k, x, 0, 1, 256); }
      const f = q.createLinearGradient(0, 0, 0, 256); f.addColorStop(0, '#000'); f.addColorStop(.7, '#000'); f.addColorStop(1, 'transparent'); q.globalCompositeOperation = 'destination-in'; q.fillStyle = f; q.fillRect(0, 0, w, 256);
    });
    g.drawImage(m, 0, h * .53, w, h * .42);
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = .28; g.drawImage(m, 0, h * .53, w, h * .42); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    const r = g.createLinearGradient(0, h * .455, 0, h * .55); r.addColorStop(0, '#d08a5c00'); r.addColorStop(.35, '#dc9a6cc0'); r.addColorStop(.7, '#8a4429e0'); r.addColorStop(1, '#5a2c1d00'); g.fillStyle = r; g.fillRect(0, h * .455, w, h * .095);
  })); t.anisotropy = 8; return t;
}
