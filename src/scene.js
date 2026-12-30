import * as THREE from 'three';
import { damp, lerp, clamp } from './config.js';
import { PPU, PITCH, onPlane } from './layers.js';
import { gradeU } from './skins.js';
// レンダラー・カメラ・ライト・空・油絵風ポストエフェクト

const POST = /* glsl */`
uniform sampler2D tMap,tDet; uniform vec2 uRes; uniform float uTime,uFlash,uExp,uPx; uniform vec2 uWipe; uniform vec3 uTint;
varying vec2 vUv;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 srgb(vec3 c){c=max(c,0.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec4 tap(vec2 uv){vec4 c=textureLod(tMap,uv,0.);c.rgb*=uExp;c.rgb/=1.+c.rgb*.18;return c;}
// Kuwahara フィルタ：4方向のうち最も均一な領域の平均色を採る → 筆で置いた色面になる。
// 原画・器・牛乳（α=0）の画素は混ぜない。輪郭のギザギザやにじみを防ぐため
vec3 oil(vec2 uv,vec3 self){
  vec2 px=uPx/uRes; vec4 acc=vec4(0.);
  for(int k=0;k<4;k++){
    vec2 s=vec2(k==0||k==3?1.:-1.,k<2?1.:-1.); vec3 m=vec3(0.),q=vec3(0.); float n=0.;
    for(int j=0;j<=RAD;j++)for(int i=0;i<=RAD;i++){vec4 c=tap(uv+vec2(i,j)*s*px);float a=smoothstep(.6,1.,c.a);m+=c.rgb*a;q+=c.rgb*c.rgb*a;n+=a;}
    if(n<.5)continue; m/=n; q=abs(q/n-m*m);
    float v=(q.r+q.g+q.b)*900.; float w=n/(1.+v*v*v*v+v); acc+=vec4(m*w,w);
  }
  return acc.a>0.?acc.rgb/acc.a:self;
}
void main(){
  vec2 uv=vUv, fc=uv*uRes/uPx;
  vec2 wob=(vec2(ns(fc*.05),ns(fc*.05+40.))-.5)*4.2*uPx/uRes;
  vec4 raw=textureLod(tMap,uv,0.); vec3 c; float brush=.5;
  if(raw.a<.004)c=srgb(raw.rgb); else {
  vec3 self=raw.rgb*uExp; c=oil(uv+wob,self/(1.+self*.18));
  brush=ns(vec2(fc.x*.09+fc.y*.05,fc.y*.45-fc.x*.2));
  float weave=(sin(fc.x*1.9)*sin(fc.y*1.9));
  c=aces(c*uTint);
  c=pow(c,vec3(1./2.2));
  { float L=dot(c,vec3(.3,.59,.11)); c=mix(c,mix(vec3(.075,.06,.05),vec3(1.05,1.0,.9),L)*(.6+.4*c/max(L,.05)),.38); }
  c*=.25+.75*2.*texture2D(tDet,fc/900.).r;
  c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.9); c=mix(c,c*c*(3.-2.*c),-.12)+vec3(.012,.012,.02);
  float mott=ns(fc*.018)+.6*ns(fc*.06+9.); float dab=ns(vec2(fc.x*.05-fc.y*.03,fc.y*.16+fc.x*.05)+mott*2.);
  float pale=1.-.85*smoothstep(.6,.82,dot(c,vec3(.3,.59,.11)));   // 白い牛乳は濁らせない
  c*=1.+((brush-.5)*.11+(dab-.5)*.13+(mott-.8)*.1)*pale+weave*.012; c+=(dab-.5)*vec3(.03,.012,-.02)*pale;
  c=mix(srgb(raw.rgb),c,raw.a); }   // 原画・器・牛乳は手を加えない
  float d=length((uv-vec2(.46,.54))*vec2(1.,.95)); c*=1.-smoothstep(.45,1.,d)*.4;
  c=mix(c,vec3(1.,.97,.88),clamp(uFlash,0.,1.));
  // 牛乳のワイプ（場面転換と大洪水）
  float asp=uRes.x/uRes.y, wave=sin(uv.x*5.*asp+uTime*5.)*.022+sin(uv.x*11.*asp-uTime*7.)*.011;
  float top=uWipe.y*1.15-.06+wave, bot=uWipe.x*1.15-.06+wave*1.2;
  float a=smoothstep(top+.002,top-.002,uv.y)*smoothstep(bot-.002,bot+.002,uv.y);
  float sh=smoothstep(.0,.05,top-uv.y);
  vec3 milk=mix(vec3(.84,.83,.80),vec3(.985,.968,.92),sh)+(brush-.5)*.03;
  c=mix(c,milk,a);
  gl_FragColor=vec4(c,1.);
}`;

const SKY = /* glsl */`
uniform vec3 uTop,uMid,uLow,uCloud; uniform float uTime,uCover,uStars; varying vec3 vP;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.;a*=.5;}return s;}
void main(){
  vec3 d=normalize(vP); float y=d.y;
  vec3 c=y>.0?mix(uMid,uTop,smoothstep(0.,.38,y)):mix(uMid,uLow,smoothstep(0.,-.4,y));
  vec2 q=vec2(atan(d.x,-d.z)*2.2,y*5.5);
  float f=fbm(q+vec2(uTime*.012,0.)); float cl=smoothstep(1.-uCover,1.25-uCover*.6,f+.12);
  float lit=fbm(q+vec2(.16,-.2)+vec2(uTime*.012,0.));
  c=mix(c,uCloud*(.55+.75*smoothstep(.75,.25,lit)),cl*.85);
  if(uStars>0.){vec2 g=vec2(atan(d.x,-d.z),y)*42.;vec2 id=floor(g);float r=h(id);vec2 o=fract(g)-.5-(vec2(h(id+3.),h(id+9.))-.5)*.6;
    c+=uStars*step(.8,r)*smoothstep(.13*(r-.6),0.,length(o))*(1.2+sin(uTime*2.+r*90.))*vec3(1.,.93,.8);}
  gl_FragColor=vec4(c,1.);
}`;

export class Stage3D {
  constructor(canvas) {
    this.mobile = matchMedia('(pointer:coarse)').matches || innerWidth < 700;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.05, 200);

    this.key = new THREE.DirectionalLight(0xffffff, 3);
    this.key.castShadow = true;
    this.key.shadow.mapSize.setScalar(2048);
    Object.assign(this.key.shadow.camera, { left: -5, right: 6, top: 6, bottom: -5, near: 0.5, far: 24 });
    this.key.shadow.bias = -0.0006; this.key.shadow.normalBias = 0.03; this.key.shadow.radius = 5;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x443322, 0.8);
    this.scene.add(this.key, this.key.target, this.hemi);
    this.key.target.position.set(0.3, 0.8, -0.3);

    this.sky = new THREE.Mesh(new THREE.SphereGeometry(80, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uCloud: { value: new THREE.Color() }, uTime: { value: 0 }, uCover: { value: 0 }, uStars: { value: 0 } },
      vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: SKY,
    }));
    this.sky.renderOrder = -10; this.scene.add(this.sky);

    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.post = new THREE.ShaderMaterial({
      defines: { RAD: this.mobile ? 2 : 3 }, depthTest: false, depthWrite: false,
      uniforms: { tMap: { value: this.rt.texture }, tDet: { value: null }, uRes: { value: new THREE.Vector2() }, uTime: { value: 0 }, uFlash: { value: 0 }, uExp: { value: 1 }, uPx: { value: 1 }, uWipe: { value: new THREE.Vector2(0, 0) }, uTint: { value: new THREE.Color(1, 1, 1) } },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: POST,
    });
    this.quad = new THREE.Scene(); const qm = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post); qm.frustumCulled = false; this.quad.add(qm);
    this.quadCam = new THREE.Camera();

    this.camPos = new THREE.Vector3(0, 2, 6); this.camLook = new THREE.Vector3();
    this.goalPos = this.camPos.clone(); this.goalLook = new THREE.Vector3();
    this.shake = 0; this.flash = 0; this.time = 0;
    this.scaleDpr = 1; this.slow = 0; this.frames = 0;
    this.calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = innerWidth, h = innerHeight; if (!w || !h) return;
    const pr = this.pr = Math.min(devicePixelRatio || 1, this.mobile ? 2 : 1.5) * this.scaleDpr;
    this.aspect = w / h;
    this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false);
    const W = Math.round(w * pr), H = Math.round(h * pr);
    this.rt.setSize(W, H); this.post.uniforms.uRes.value.set(W, H); this.post.uniforms.uPx.value = Math.max(0.8, pr * 0.95);
    this.camera.aspect = this.aspect; this.camera.updateProjectionMatrix();
  }
  setMood(m) {
    this.key.color.set(m.key); this.key.intensity = m.keyI; this.key.position.set(...m.keyPos);
    this.hemi.color.set(m.hemi[0]); this.hemi.groundColor.set(m.hemi[1]); this.hemi.intensity = m.hemi[2];
    this.scene.fog = m.fog ? new THREE.Fog(m.fog[0], m.fog[1], m.fog[2]) : null;
    const w = m.shadow ?? 5.5, sc = this.key.shadow.camera; Object.assign(sc, { left: -w, right: w, top: w, bottom: -w }); sc.updateProjectionMatrix();   // 影の範囲を絞るほど縁が細かい
    gradeU.uGE.value = m.exposure ?? 1; gradeU.uGT.value.set(m.tint ?? '#ffffff');
    this.post.uniforms.uExp.value = m.exposure ?? 1; this.post.uniforms.uTint.value.set(m.tint ?? '#ffffff');
    const u = this.sky.material.uniforms; this.sky.visible = !!m.sky;
    if (m.sky) { u.uTop.value.set(m.sky[0]); u.uMid.value.set(m.sky[1]); u.uLow.value.set(m.sky[2]); u.uCloud.value.set(m.sky[3]); u.uCover.value = m.cover ?? 0; u.uStars.value = m.stars ?? 0; }
  }
  lens(f) { if (this.camera.fov !== f) { this.camera.fov = f; this.camera.updateProjectionMatrix(); } }
  // プレイ用カメラ。z=0 で原画の構図、1 で器に寄る。mode='kitchen' は左端を原画の左端に合わせる
  framePour(z, focusY, mode, snap) {
    this.lens(30); const a = this.aspect, e = z * z * (3 - 2 * z), H0 = Math.max(6.3, Math.min(3.4 / a, 7.6)), W = H0 * PPU * a;
    const cx = mode === 'kitchen' ? clamp(W / 2 + 25, 790, 2200) : lerp(790, 960, clamp((a - .5) / 1.1)), cy = lerp(-25, 40, clamp(1.3 - a)) + H0 * PPU / 2;
    const H1 = Math.max(2.7, 2.15 / a), H = Math.exp(lerp(Math.log(H0), Math.log(H1), e)), D = H / .5359, p = lerp(PITCH, .47, e);
    onPlane(cx, cy, this.goalLook).lerp(_v.set(0, focusY + .22, 0), e);
    this.goalPos.set(this.goalLook.x, this.goalLook.y + Math.sin(p) * D, this.goalLook.z + Math.cos(p) * D);
    if (snap) { this.camPos.copy(this.goalPos); this.camLook.copy(this.goalLook); }
  }
  bump(s) { this.shake = Math.max(this.shake, this.calm ? s * 0.15 : s); }
  update(dt, raw) {
    this.time += raw; const k = 5;
    this.camPos.lerp(this.goalPos, 1 - Math.exp(-k * dt)); this.camLook.lerp(this.goalLook, 1 - Math.exp(-k * dt));
    this.shake = damp(this.shake, 0, 6, raw); this.flash = damp(this.flash, 0, 5, raw);
    const t = this.time, s = this.shake, sway = this.still ? 0 : 1;
    this.camera.position.copy(this.camPos).add(_v.set(Math.sin(t * 71) * s + Math.sin(t * .5) * .018 * sway, Math.sin(t * 83 + 1) * s + Math.sin(t * .37) * .014 * sway, 0));
    this.camera.lookAt(this.camLook); this.camera.rotateZ(Math.sin(t * 57) * s * 0.12);
    this.sky.position.copy(this.camera.position); this.sky.material.uniforms.uTime.value = t;
    this.post.uniforms.uTime.value = t; this.post.uniforms.uFlash.value = this.flash;
  }
  render() {
    const r = this.renderer;
    r.setRenderTarget(this.rt); r.render(this.scene, this.camera);
    r.setRenderTarget(null); r.render(this.quad, this.quadCam);
  }
  // 重い端末では解像度を自動で下げる
  adapt(raw) {
    if (document.hidden || raw > 0.2) return;
    this.slow += raw; if (++this.frames < 70) return;
    const avg = this.slow / this.frames; this.slow = this.frames = 0;
    // まず筆致の計算を軽くし、解像度は輪郭が荒れない範囲でだけ下げる
    if (avg > 1 / 42) {
      const P = this.post; if (P.defines.RAD > 1) { P.defines.RAD--; P.needsUpdate = true; } else if (this.pr > 1.3) { this.scaleDpr *= 0.87; this.resize(); }
    }
  }
}
const _v = new THREE.Vector3();
