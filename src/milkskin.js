import * as THREE from 'three';
// 牛乳の質感。白く塗るのではなく、牛乳に見える理由をひとつずつ足している。
//  1. 光が中に染みる … 影の境目がぼけ、影は灰色でなく温かいベージュになる（wrap と3色の階調）
//  2. 表面は濡れている … 窓の映り込みと細いハイライトが、波紋に合わせてゆがむ
//  3. 器の色が縁に映る … 器との境目だけ色が濃くなる（uBleed）
//  4. 流れに筋がある … 落ちる速さで筋が流れ、薄い縁は少し透けて見える

export const milkU = {
  uMT: { value: 0 }, uLand: { value: new THREE.Vector2() }, uRip: { value: 0 }, uFill: { value: 0 }, uWin: { value: 1 }, uOver: { value: 0 },
  uBleed: { value: new THREE.Color('#e8b48c') }, uMTint: { value: new THREE.Color(1, 1, 1) },
};
const SHADE = ['#a19384', '#e4dccf', '#fcf8f0'];      // 影・中間・明るい所の色
const v3 = h => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };

const FN = /* glsl */`
uniform float uMT,uRip,uFill,uWin,uOver; uniform vec2 uLand; uniform vec3 uBleed,uMTint;
float mh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float mn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mh(i),mh(i+vec2(1,0)),f.x),mix(mh(i+vec2(0,1)),mh(i+vec2(1,1)),f.x),f.y);}
float box(vec2 p,vec2 b,float s){vec2 d=smoothstep(b+s,b-s,abs(p));return d.x*d.y;}`;

const LIGHT = /* glsl */`
{
  vec3 N=normalize(normal),V=normalize(vViewPosition),L=directionalLights[0].direction;
  float lumK=dot(directionalLights[0].color,vec3(.333)),nl=max(dot(N,L),0.);
  float sh=nl>.05?clamp(dot(reflectedLight.directDiffuse,vec3(.333))/(nl*lumK*dot(diffuseColor.rgb,vec3(.333))*RECIPROCAL_PI+1e-4),0.,1.):1.;
  float ao=1.,glint=0.; vec3 bleed=vec3(1.);
  #ifdef DISC
    vec2 q=vOb.xz-uLand; float d=length(q)+1e-4,rho=length(vMq);
    float s1=uRip*(.26*cos(d*34.-uMT*21.)*exp(-d*3.2)+.16*cos(d*19.-uMT*13.)*exp(-d*1.8))-uRip*.9*d*18.*exp(-d*d*200.);
    vec2 sl=q/d*s1; float e=.05; vec2 w0=vOb.xz*2.6+vec2(uMT*.22,-uMT*.17);
    sl+=vec2(mn(w0+vec2(e,0.))-mn(w0-vec2(e,0.)),mn(w0+vec2(0.,e))-mn(w0-vec2(0.,e)))*(.35+.7*uRip);
    float men=smoothstep(.93,1.,rho)*(1.-uOver); sl-=normalize(vMq+1e-4)*men*.55;            // 縁でわずかにせり上がる
    vec3 nw=normalize(vec3(-sl.x,1.,-sl.y)); N=normalize((viewMatrix*vec4(nw,0.)).xyz);
    ao=(1.-.42*(1.-uOver)*smoothstep(.72,1.,rho))*mix(.8,1.,uFill); bleed=mix(vec3(1.),uBleed,.55*(1.-uOver)*smoothstep(.7,1.,rho));
    vec2 g=vMq+nw.xz*1.5-vec2(-.4,-.34); g=vec2(g.x*.94+g.y*.34,g.y*.94-g.x*.34);     // 左の窓の映り込み
    float win=box(g,vec2(.23,.15),.03)*(1.-.75*(1.-smoothstep(.008,.022,min(abs(g.x),abs(g.y)))));
    float moon=smoothstep(1.,.35,length(g/vec2(.3,.13)));
    glint=mix(moon,win,uWin)*.9;
  #endif
  float ndl=dot(N,L),ndv=max(dot(N,V),0.),lit=clamp((ndl+.55)/1.5,0.,1.)*mix(.66,1.,sh)*ao;
  #ifdef STREAM
    float str=mn(vec2(cos(vFl.y)*2.2+sin(vFl.y)*1.4,(vFl.x-uMT)*13.))*.6+mn(vec2(vFl.y*2.4+7.,(vFl.x-uMT)*27.))*.4;
    lit+=.1+(str-.5)*.42*smoothstep(.0,.12,vFl.x); lit=clamp(lit,0.,1.);
  #endif
  vec3 mk=mix(${v3(SHADE[0])},${v3(SHADE[1])},smoothstep(.05,.55,lit)); mk=mix(mk,${v3(SHADE[2])},smoothstep(.45,.95,lit));
  mk*=bleed;
  #ifdef STREAM
    mk=mix(mk,${v3(SHADE[0])}*1.15,pow(1.-ndv,2.2)*.42);                                // 薄い縁
    mk=mix(vec3(.030,.017,.012),mk,smoothstep(.0,1.,vIn));                               // 壺の中は暗い
  #endif
  vec3 H=normalize(L+V); float nh=max(dot(N,H),0.),fr=pow(1.-ndv,4.);
  float spec=pow(nh,140.)*.85+pow(nh,22.)*.14;
  #ifdef DISC
    vec3 Rw=transpose(mat3(viewMatrix))*reflect(-V,N); mk=mix(mk,mk*mix(.55,1.12,smoothstep(-.7,.7,-Rw.x-Rw.z*.4)),min(1.,fr*2.2));
    spec*=.5;
  #endif
  #ifdef STREAM
    spec*=vIn*(.55+.9*str);
  #endif
  mk*=uMTint; mk+=(vec3(1.,.985,.95)*mix(vec3(1.),uMTint,.5)-mk)*clamp((spec+glint)*mix(.35,1.,sh),0.,1.);
  outgoingLight=mk;
}`;

// kind: 'DISC'（液面） 'STREAM'（流れ） ''（しずく・垂れ・水たまり）
export function milky(m, kind = '') {
  m.userData.painted = true; m.fog = false; if (kind) m.defines = { ...m.defines, [kind]: 1 };
  const prev = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') ? m.onBeforeCompile : null;
  const decl = kind === 'DISC' ? 'varying vec3 vOb;varying vec2 vMq;' : kind === 'STREAM' ? 'varying vec2 vFl;varying float vIn;' : '';
  const attr = kind === 'DISC' ? 'attribute vec2 mq;' : kind === 'STREAM' ? 'attribute vec3 fl;' : '', set = kind === 'DISC' ? 'vOb=position;vMq=mq;' : kind === 'STREAM' ? 'vFl=fl.xy;vIn=fl.z;' : '';
  m.onBeforeCompile = (s, r) => {
    prev?.(s, r); Object.assign(s.uniforms, milkU);
    s.vertexShader = decl + attr + '\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + set);
    s.fragmentShader = s.fragmentShader.replace('void main() {', decl + FN + '\nvoid main() {').replace('#include <opaque_fragment>', LIGHT + '\n#include <opaque_fragment>').replace(/\}\s*$/, 'gl_FragColor=vec4(gl_FragColor.rgb,0.);}');
  };
  m.customProgramCacheKey = () => `milk${kind}${prev ? prev.toString().length : ''}`; return m;
}
export const milkMat = (kind, o = {}) => milky(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, ...o }), kind);
