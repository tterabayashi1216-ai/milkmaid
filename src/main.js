import { Stage3D } from './scene.js';
import { MirroredRepeatWrapping, NoColorSpace } from 'three';
import { setGrain, toTexture } from './textures.js';
import { loadArt, art, emptyKitchen, fixAdditive } from './layers.js';
import { builders } from './stages/index.js';
import { Milkmaid } from './figure.js';
import { Milk } from './milk.js';
import { Effects } from './effects.js';
import { Sound } from './audio.js';
import { UI } from './ui.js';
import { Game } from './game.js';

const $ = id => document.getElementById(id);
async function boot() {
  const s3d = new Stage3D($('view')), scene = s3d.scene, ui = new UI(), sound = new Sound();
  await loadArt(); setGrain(art.detail.image);
  const det = art.detail; det.wrapS = det.wrapT = MirroredRepeatWrapping; det.colorSpace = NoColorSpace; det.needsUpdate = true; s3d.post.uniforms.tDet.value = det;
  const maid = new Milkmaid(); scene.add(maid.group);
  const milk = new Milk(scene), fx = new Effects(scene), envs = {};
  const size = t => t.image.width / t.image.height, painting = { texture: art.painting, aspect: size(art.painting) };
  const empty = toTexture(emptyKitchen()), left = { texture: empty, aspect: size(empty) };   // 2面以降の額縁には、もう女がいない
  for (const k of ['gallery', 'kitchen', 'canal', 'clouds', 'space']) { envs[k] = builders[k](k === 'gallery' ? painting : left); scene.add(envs[k].group); }
  fixAdditive(scene);

  const game = new Game({ s3d, ui, sound, maid, milk, fx, envs }); game.toTitle(); ui.ready();

  // 入力：長押しひとつだけ
  const onUI = e => e.target.closest?.('button,a');
  addEventListener('pointerdown', e => { if (e.button || onUI(e)) return; game.press(); });
  for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => game.release());
  addEventListener('keydown', e => { if (e.code !== 'Space') return; if (onUI(e)) return; e.preventDefault(); if (e.repeat) return; if (game.state === 'title') game.start(); else game.press(); });
  addEventListener('keyup', e => { if (e.code === 'Space') game.release(); });
  addEventListener('contextmenu', e => { if (!onUI(e)) e.preventDefault(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) game.release(); });
  for (const id of ['start', 'again']) $(id).addEventListener('click', e => { e.currentTarget.blur(); game.start(); });
  const mute = $('mute'), sync = () => { mute.setAttribute('aria-pressed', sound.muted); mute.setAttribute('aria-label', sound.muted ? '音を出す' : '音を消す'); };
  mute.addEventListener('click', () => { sound.unlock(); sound.setMuted(!sound.muted); sync(); mute.blur(); }); sync();

  let last = performance.now();
  const debug = new URLSearchParams(location.search).has('debug');
  const loop = now => { requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; if (debug && window.__game.paused) return; s3d.adapt(raw); game.update(raw); s3d.render(); };
  if (debug) window.__game = game;
  requestAnimationFrame(loop);
}
boot().catch(e => { console.error(e); const f = $('fatal'); f.hidden = false; f.textContent = 'ゲームを読み込めませんでした。WebGL対応ブラウザとインターネット接続を確認してください。'; });
