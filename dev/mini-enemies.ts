import Phaser from 'phaser';
import { WORLD } from '../src/game/config';
import { ForestScene } from '../src/game/scene';
import { parseSave } from '../src/game/save';
import { GameSimulation } from '../src/game/simulation';
import type { Enemy, EnemyKind, RunState } from '../src/game/types';

import sheet from './grorm/taur_walk_1.png';
import { buildGrormAtlas, key, sole, cell } from './grorm/atlas';

import dragonSheet from './grorm/RedDragon.png';
import { buildDragonAtlas, dragonKey } from './grorm/dragon';

import { buildBeastAtlas, herd, type Beast } from './grorm/herd';
import { buildChargerAtlas, chargerSources, type Charger } from './grorm/forest-chargers';

import { buildFinalAtlas, finalSources, type FinalLook } from './grorm/final-boss';

const finalLooks = Object.keys(finalSources) as FinalLook[];
const beasts = Object.keys(herd) as Beast[];
const chargers = Object.keys(chargerSources) as Charger[];
const lookTextures = { detail: key, dragon: dragonKey, mammoth: 'mammoth', boar: 'boar', ram: 'ram', grizzly: 'grizzly', minotaur: 'minotaur' };
type GrormLook = 'classic' | keyof typeof lookTextures;
class EnemyStudy extends ForestScene {
 look: GrormLook = 'boar';
 briarDragon = true;
 finalLook: 'classic' | FinalLook = 'necromancer';
 override preload() {
  super.preload();
  this.load.image('wartotaur-source', sheet);
  this.load.image('dragon-source', dragonSheet);
  for (const id of finalLooks) this.load.image(id+'-source', finalSources[id]);
  for (const id of beasts) this.load.image(id+'-source', herd[id].url);
  for (const id of chargers) this.load.image(id+'-source', chargerSources[id]);
 }
 override create() {
  buildGrormAtlas(this, this.textures.get('wartotaur-source').getSourceImage() as HTMLImageElement);
  buildDragonAtlas(this, this.textures.get('dragon-source').getSourceImage() as HTMLImageElement);
  for (const id of beasts) buildBeastAtlas(this, id);
  for (const id of chargers) buildChargerAtlas(this, id);
  for (const id of finalLooks) buildFinalAtlas(this, id);
  super.create();
 }
 protected override miniActorPose(enemy: Enemy, state: RunState) {
  const pose = super.miniActorPose(enemy, state, enemy.kind === 'boss' && this.look === 'boar');
  if (enemy.kind === 'briar' && this.briarDragon) return { ...pose, texture: dragonKey, frame: pose.frame % 21, originY: sole/cell, scale: 2 };
  if (enemy.kind === 'warden' && this.finalLook !== 'classic') return { ...pose, texture: this.finalLook, frame: pose.frame % 21, originY: sole/cell, scale: 2 };
  if (this.look === 'boar') return pose;
  if (enemy.kind !== 'boss' || this.look === 'classic') return pose;
  return { ...pose, texture: lookTextures[this.look], frame: pose.frame % 21, originY: sole / cell, scale: 2 };
 }
}
const descriptions = {
 common: '슬라임, 고블린, 박쥐, 해골 궁수, 갑주병, 주술사',
 boss: '주황 화살표 경로를 따라 돌진. 멈춘 지점 주위에 균열 공격.',
 briar: '청록 조준점 두 곳을 차례로 포격.',
 warden: '보라 뿌리 표식, 다섯 갈래 부채꼴, 방사형 투사체를 차례로 사용.',
};
type Example = keyof typeof descriptions;
const query = new URLSearchParams(location.search).get('case');
let selected: Example = query && Object.hasOwn(descriptions, query) ? query as Example : 'common';
const buttons = document.querySelectorAll<HTMLButtonElement>('[data-case]');
const description = document.querySelector('#description')!;
const scene = new EnemyStudy(true, false, 'mini', true, false, true);
const study = document.querySelector<HTMLElement>('#grorm-tools')!;
const freeze = document.querySelector<HTMLButtonElement>('#freeze')!;
let frozen = false;
scene.audio.music = 0;
scene.audio.sfx = 0;

function show(example: Example) {
 selected = example;
 study.hidden = example === 'common';
 for (const group of study.querySelectorAll<HTMLElement>('[data-options]')) group.hidden = group.dataset.options !== example;
 frozen = false;
 freeze.textContent = '장면 멈춤';
 for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.case === example));
 description.textContent = descriptions[example];
 if (!scene.controls) return;
 const sim = new GameSimulation('warrior', parseSave(null), () => .41);
 const { state } = sim;
 state.nextBoss = Infinity;
 state.player.x = 210;
 state.player.y = 492;
 const enemies: Enemy[] = [];
 const add = (kind: EnemyKind, x: number, y: number) => {
  const enemy = sim.spawnEnemy(kind, x, y)!;
  enemy.timer = 1.25;
  enemies.push(enemy);
 };
 if (example === 'common') {
  add('slime', 78, 253);
  add('goblin', 160, 218);
  add('bat', 345, 192);
  add('skeleton', 90, 143);
  add('brute', 327, 270);
  add('shaman', 268, 133);
 } else {
  add(example, 195, 232);
 }
 const roster = new Set(enemies);
 scene.onFrame = () => {
  // The display loops without settling an expedition or touching web saves.
  state.enemies = state.enemies.filter(enemy => roster.has(enemy));
  state.player.hp = state.player.maxHp;
  for (const enemy of enemies) {
   enemy.hp = enemy.maxHp;
   if (!state.enemies.includes(enemy)) state.enemies.push(enemy);
  }
  if (state.status !== 'running' && !frozen) state.status = 'running';
 };
 scene.setRun(sim);
}

for (const button of study.querySelectorAll<HTMLButtonElement>('[data-skin]')) button.onclick = () => {
 const skin = button.dataset.skin;
 if (selected === 'warden' && (skin === 'classic' || skin === 'necromancer' || skin === 'purpleDemon')) scene.finalLook = skin;
 if (selected === 'briar') scene.briarDragon = skin === 'dragon';
 for (const option of button.parentElement!.querySelectorAll('button')) option.setAttribute('aria-pressed', String(option === button));
};
const looks = study.querySelectorAll<HTMLButtonElement>('[data-look]');
for (const button of looks) button.onclick = () => {
 const look = button.dataset.look;
 if (!look || (look !== 'classic' && !Object.hasOwn(lookTextures, look))) return;
 scene.look = look as GrormLook;
 for (const option of looks) option.setAttribute('aria-pressed', String(option === button));
};
freeze.onclick = () => {
 if (!scene.simulation) return;
 frozen = !frozen;
 scene.simulation.state.status = frozen ? 'paused' : 'running';
 freeze.textContent = frozen ? '계속 재생' : '장면 멈춤';
};
for (const button of buttons) button.addEventListener('click', () => show(button.dataset.case as Example));
document.querySelector('#replay')!.addEventListener('click', () => show(selected));
scene.onReady = () => show(selected);

new Phaser.Game({
 type: Phaser.AUTO, parent: 'field', width: WORLD.width, height: WORLD.height,
 backgroundColor: '#233d2e', pixelArt: true, roundPixels: true, antialias: false,
 scene, scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
 audio: { noAudio: true }, banner: false,
});
