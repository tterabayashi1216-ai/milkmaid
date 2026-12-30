import { gallery } from './gallery.js';
import { kitchen } from './kitchen.js';
import { canal } from './canal.js';
import { clouds } from './clouds.js';
import { space } from './space.js';
// ステージ定義：順番・名前・注ぐ器・曲

export const STAGES = [
  { id: 'kitchen', num: 'I', name: '台所', sub: 'De Keuken', song: 'kitchen', vessels: ['bowl'], items: ['鉢'] },
  { id: 'canal', num: 'II', name: '運河', sub: 'De Gracht', song: 'canal', vessels: ['klomp', 'boat'], items: ['木靴', '小舟'] },
  { id: 'clouds', num: 'III', name: '雲の上', sub: 'Boven de Wolken', song: 'clouds', vessels: ['moon', 'cloud'], items: ['三日月', '雲の盃'] },
  { id: 'space', num: 'IV', name: '宇宙', sub: 'De Melkweg', song: 'space', vessels: ['chalice'], items: ['銀河の盃'] },
];
export const builders = { gallery, kitchen, canal, clouds, space };
