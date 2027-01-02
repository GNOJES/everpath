import { regionalBoss, type RegionalBoss } from './regional-bosses';
import { RegionalBossMotion, bossFootOrigin } from './regional-boss-motion';
import { loadBossTiles, drawBossArt, drawRootPillar } from './regional-boss-art';
import { renderFinalRegionMotes, renderFinalRegionTell, renderPoisonPool } from './regional-effects';
import { creatureFrames, regionalArt } from './regional-art';
import Phaser from 'phaser';
import blossoms from './assets/kenney/blossoms.png?no-inline';
import shrub from './assets/kenney/shrub.png?no-inline';
import sprout from './assets/kenney/sprout.png?no-inline';
import clickSample from './assets/kenney/click-001.mp3?no-inline';
import { frostSlow } from './combat-scaling';
import { effects } from './hero-balance';
import { createArt, preloadPack, type PreviewPack } from './art';
import { MIDDLE_BOSS_WAVES } from './encounters';
import { miniEnemyPose, miniEnemyTexture, renderMiniBossHazard, renderMiniBossTell, renderWardenSweep } from './mini-enemies';
import { storybookShot, storybookSlash } from './storybook-effects';
import { BOSS_PATTERN, WORLD as W, HEROES, ENEMIES, FROST_AURA, WIND_WARD, SKILLS, isBoss, enemyDefeatDuration } from './config';
import { PlayerInput } from './input';
import { GameSimulation } from './simulation';
import { GameAudio } from './audio';
import { OpeningFeedback } from './opening-feedback';
import { clamp } from './math';
import { junctionTexture, drawSign } from './crossroad-art';
import { drawMoonString, renderArcherField, renderArrowRain, renderArrowShot, renderFrostAura, renderMageShot, renderMeteorShower, renderShield, renderSkillEffect, renderSkillShot, renderSwordCut, renderWindWard } from './skill-effects';
import { branchNodesFor, crossroadArrival, crossroadPads, worldNodeById } from './world-map';
import type { InputObservation } from '../diagnostics/types';
import type { BiomeTheme, BossStyle, Effect, Projectile, Enemy, EnemyKind, RunState, Vec } from './types';
import wardenHydraAtlas from './assets/preview-packs/mini/warden-hydra.png?no-inline';
import wardenNecromancerAtlas from './assets/preview-packs/mini/warden-necromancer.png?no-inline';
import grormWolfAtlas from './assets/preview-packs/mini/grorm-wolf.png?no-inline';
import grormBoarAtlas from './assets/preview-packs/mini/grorm-boar.png?no-inline';
import flowerEntAtlas from './assets/preview-packs/mini/flower-ent.png?no-inline';
import briarDragonAtlas from './assets/preview-packs/mini/briar-dragon.png?no-inline';
import miniEnemyAtlas from './assets/preview-packs/mini/enemy-motion.png?no-inline';

const heroScale = 2;
// Match Phaser's 32-point ellipse without allocating a new point array per actor and frame.
const shadowOutline = Array.from({ length: 32 }, (_, i) => {
 const angle = i * Math.PI / 16;
 return { x: Math.cos(angle), y: Math.sin(angle) };
});
const bossFoot = 50 / 56;
const bossStyleSheets: Record<Exclude<BossStyle,RegionalBoss>, { key: string; url: string; foot: number; head: number; flipAim?: boolean }> = {
 wolf: { key: 'mini-grorm-wolf', url: grormWolfAtlas, foot: bossFoot, head: 44, flipAim: true },
 boar: { key: 'mini-grorm-boar', url: grormBoarAtlas, foot: bossFoot, head: 48, flipAim: true },
 ent: { key: 'mini-flower-ent', url: flowerEntAtlas, foot: bossFoot, head: 76 },
 dragon: { key: 'mini-briar-dragon', url: briarDragonAtlas, foot: bossFoot, head: 84, flipAim: true },
 hydra: { key: 'mini-warden-hydra', url: wardenHydraAtlas, foot: bossFoot, head: 96 },
 necromancer: { key: 'mini-warden-necromancer', url: wardenNecromancerAtlas, foot: bossFoot, head: 88 },
};
const bossSheets = {
 boss: bossStyleSheets.wolf,
 briar: bossStyleSheets.ent,
 warden: bossStyleSheets.hydra,
};
const themeTints: Record<BiomeTheme, number> = {
 forest: 0xffffff,
 swamp: 0x76b89c,
 canyon: 0xc98962,
 ruins: 0x7f8eb8,
 citadel: 0xa078b5,
 caldera: 0xb56a5c,
};
// These trimmed silhouettes all share the same center line through the boots.
const heroPivotX = 8.5;
const heavyHitDuration = .18;
const enemyDebris: Partial<Record<EnemyKind, number>> = {
 slime: 0x95d447, goblin: 0xf09a43, bat: 0xa78ce9, skeleton: 0xf7eccf, brute: 0xa2b989, shaman: 0x94d764, boss: 0xbcc5df,
};

class ImagePool {
 private images: Phaser.GameObjects.Image[] = [];
 constructor(private scene: Phaser.Scene) {}
 at(index: number, texture: string) { let image = this.images[index]; if (!image) { image = this.scene.add.image(0, 0, texture); this.images.push(image); } image.setVisible(true); if (image.texture.key !== texture) image.setTexture(texture); return image; }
 trim(count: number) { for (let i = count; i < this.images.length; i++) this.images[i].setVisible(false); }
}
export class ForestScene extends Phaser.Scene {
 simulation?: GameSimulation; controls!: PlayerInput; audio: GameAudio;
 onReady?: () => void; onFrame?: (state?: RunState, endFxTime?: number) => void; onPause?: () => void; onInputObservation?: (event: InputObservation) => void; onInputFrame?: (at: number) => void;
 private announcedBosses = new Set<number>();
 private miniStrike?: { angle: number; time: number };
 private miniWalkTime = 0;
 private magicTrail = new WeakMap<Projectile, Vec[]>();
 private wardenSweep?: { from: Vec; angle: number; time: number };

 private miniIsWalking = false;
 private enemyClock = 0;
 private readonly bossMotion = new RegionalBossMotion();
 private shoves = new Map<Enemy, { from: Vec; to: Vec; start: number }>();
 private falls = new Map<Enemy, number>();
 private flashes = new WeakMap<Enemy, number>();
 private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
 private enemyAttacks = new WeakMap<Enemy, number>();
 private enemyHits = new WeakMap<Enemy, { start: number; angle: number; heavy: boolean }>();
 private opening?: OpeningFeedback;
 private ground!: Phaser.GameObjects.TileSprite; private actors!: ImagePool; private shots!: ImagePool;
 private shadows!: Phaser.GameObjects.Graphics; private groundFx!: Phaser.GameObjects.Graphics; private hazardFx!: Phaser.GameObjects.Graphics; private fx!: Phaser.GameObjects.Graphics; private joystick!: Phaser.GameObjects.Graphics;
 private hero!: Phaser.GameObjects.Image; private fallenWarden!: Phaser.GameObjects.Image; private companions: Phaser.GameObjects.Image[] = []; private scenery: { image: Phaser.GameObjects.Image; y: number; x: number }[] = [];
 private labels: Phaser.GameObjects.Text[] = []; private titleScroll = 0; private clock = 0; private lastEffect = 0; private endFxTime = 0;
 private junction?: Phaser.GameObjects.Image;
 private currentTheme: BiomeTheme = 'forest'; private crossroadLabels: Phaser.GameObjects.Text[] = [];
 constructor(private readonly storybook = false, private readonly cc0 = false, private readonly previewPack?: PreviewPack, private readonly miniEnemies = false, miniAudio = false, private readonly openingPreview = false, private readonly combatPolish = false) {
  super('forest');
  this.audio = new GameAudio(cc0 ? clickSample : undefined, miniAudio);
 }
 preload() {
  loadBossTiles(this);
  if (this.previewPack) preloadPack(this, this.previewPack);
  if (this.miniEnemies) {
   this.load.spritesheet(miniEnemyTexture, miniEnemyAtlas, { frameWidth: 24, frameHeight: 24 });
   for (const sheet of Object.values(bossStyleSheets)) this.load.spritesheet(sheet.key, sheet.url, { frameWidth: 56, frameHeight: 56 });
  }
  if (!this.cc0) return;
  this.load.image('kenney-blossoms', blossoms);
  this.load.image('kenney-shrub', shrub);
  this.load.image('kenney-sprout', sprout);
 }
 private storybookOpening(s: RunState) {
  return this.storybook && s.elapsed < MIDDLE_BOSS_WAVES[1].at;
 }
 get combatEffectsEnabled() { return this.combatPolish; }
 create() {
  for (const [theme, roster] of Object.entries(regionalArt)) {
   for (const [kind, model] of Object.entries(roster)) {
    const key = theme + '-' + kind;
    if (this.textures.exists(key)) continue;
    const texture = this.textures.addCanvas(key, creatureFrames(model));
    for (let i = 0; i < 7; i++) texture?.add(i, 0, i * 20, 0, 20, 20);
   }
  }
  this.audio.preloadBattle();
  createArt(this, this.storybook, this.previewPack); this.ground = this.add.tileSprite(216, 384, 432, 768, 'terrain').setDepth(-10);
  this.shadows = this.add.graphics().setDepth(5); this.groundFx = this.add.graphics().setDepth(10); this.hazardFx = this.add.graphics().setDepth(20); this.fx = this.add.graphics().setDepth(2000); this.joystick = this.add.graphics().setDepth(3000);
  if (!this.previewPack || !this.textures.exists('pack-terrain')) {
   for (let i = 0; i < 24; i++) { const row = Math.floor(i / 2), left = i % 2 === 0; const x = left ? 8 + Math.sin(i * 41) * 28 : 417 + Math.sin(i * 17) * 25; const y = row * 102 - 120; const image = this.add.image(x, y, i % 4 === 0 ? 'pine' : 'tree').setOrigin(.5, 1).setScale(i % 4 === 0 ? 1.25 : 1.35); this.scenery.push({ image, x, y }); }
   const props = ['bush', 'rock', 'bush', 'mushroom', 'stump'];
   const cc0Props = ['kenney-shrub', 'kenney-sprout', 'kenney-blossoms', 'mushroom', 'stump'];
   for (let i = 0; i < 22; i++) {
    const x = i % 2 ? 323 + (i * 17 % 59) : 48 + (i * 17 % 58), y = i * 56;
    const slot = i % props.length;
    const candidate = cc0Props[slot];
    const key = this.cc0 && this.textures.exists(candidate) ? candidate : props[slot];
    const image = this.add.image(x, y, key).setOrigin(.5, 1).setScale(1.7);
    this.scenery.push({ image, x, y });
   }
   for (const [x, y] of [[133, 480], [299, 1010]]) { const image = this.add.image(x, y, 'lantern').setOrigin(.5, 1).setScale(1.8); this.scenery.push({ image, x, y }); }
  }
  this.actors = new ImagePool(this); this.shots = new ImagePool(this); this.hero = this.addTitleHero(216, 515, 'warrior');
  if (this.openingPreview) this.opening = new OpeningFeedback();
  this.fallenWarden = this.add.image(0, 0, 'warden').setOrigin(.5, .8).setVisible(false);
  if (this.miniEnemies) this.fallenWarden.setTexture(bossSheets.warden.key, 7).setOrigin(.5, bossSheets.warden.foot);
  this.companions = [this.addTitleHero(174, 559, 'archer'), this.addTitleHero(263, 548, 'mage')];
  this.controls = new PlayerInput(this.game.canvas, () => this.onPause?.(), event => this.onInputObservation?.(event));
  this.events.once('shutdown', () => this.controls.destroy()); this.onReady?.();
 }
 setRun(sim?: GameSimulation) {
  if (this.simulation) {
   this.simulation.onSound = undefined;
   this.simulation.onBasicAttack = undefined;
   this.simulation.onEnemyAttack = undefined;
   this.simulation.onFeedback = undefined;
  }
  this.simulation = sim;
  if (sim) {
   sim.onSound = (cue,step) => this.audio.playCue(cue, this.storybookOpening(sim.state),step);
   sim.onBasicAttack = angle => {
    if (this.previewPack === 'mini') this.miniStrike = { angle, time: this.clock };
    this.audio.attack(sim.state.hero, sim.state.evolved);
   };
   if (this.miniEnemies) sim.onEnemyAttack = enemy => {
    this.enemyAttacks.set(enemy, this.enemyClock);
    if (enemy.kind === 'warden' && !enemy.bossCast && enemy.phase === 'warn') {
     this.wardenSweep = { from: { x: enemy.x, y: enemy.y }, angle: Math.atan2(enemy.aim.y, enemy.aim.x), time: this.enemyClock };
    }
   };
   sim.onFeedback = event => {
    const polished = this.combatEffectsEnabled;
    if (event.kind === 'shove') {
     this.shoves.set(event.enemy, { from: event.from, to: event.to, start: this.enemyClock });
     this.falls.delete(event.enemy);
    } else if (event.kind === 'enemyHit') {
     const previous = this.enemyHits.get(event.enemy);
     if (event.heavy || !previous?.heavy || this.clock - previous.start >= heavyHitDuration) {
      this.enemyHits.set(event.enemy, { start: this.clock, angle: event.angle, heavy: event.heavy });
     }
     if (polished && !this.reducedMotion.matches) this.flashes.set(event.enemy, this.clock);
    } else if (event.kind === 'enemyDefeat') {
     if (polished && !this.reducedMotion.matches && event.enemy.kind !== 'warden') this.recordEnemyFall(event.enemy);
    } else if (this.opening) {
     if (this.opening.record(event, this.clock)) this.audio.openingTreasure();
     if (event.kind === 'strike') this.audio.openingImpact(event.style, polished);
     if (event.kind === 'hurt' && polished) this.audio.hurt(event.cause);
    }
   };
   this.audio.beginRun(sim.state.finalSpawned, worldNodeById(sim.state.actNode).theme);
  } else {
   this.audio.syncMusic();
  }
  this.controls?.reset();
  this.lastEffect = 0;
  this.endFxTime = 0;
  this.announcedBosses.clear();
  this.miniStrike = undefined;
  this.magicTrail = new WeakMap();
  this.wardenSweep = undefined;
  this.miniWalkTime = 0;
  this.miniIsWalking = false;
  this.enemyClock = 0;
  this.shoves.clear();
  this.falls.clear();
  this.flashes = new WeakMap();
  this.enemyAttacks = new WeakMap();
  this.enemyHits = new WeakMap();
  this.opening?.reset();
 }
 update(_time: number, delta: number) {
  const dt = Math.min(delta / 1000, .05); const sim = this.simulation;
  const visualStep = dt * (sim?.speedMultiplier ?? 1);
  if (!sim || sim.state.status === 'running') this.clock += visualStep;
  if (sim?.state.status === 'crossroad') {
   this.clock += dt;
   this.miniStrike = undefined;
  }
  if (sim) {
   const direction = this.controls.direction();
   const { x, y } = sim.state.player;
   if (sim.state.status === 'running' || sim.state.status === 'crossroad') {
    this.onInputFrame?.(performance.now());
    if (sim.state.status === 'running' && sim.state.timeStopRemaining <= 0) this.enemyClock += visualStep;
    sim.update(dt, direction);
    if (this.previewPack === 'mini') {
     this.miniIsWalking = x !== sim.state.player.x || y !== sim.state.player.y;
     this.miniWalkTime = this.miniIsWalking ? this.miniWalkTime + (sim.state.status === 'crossroad' ? dt : visualStep) : 0;
    }
   }
  } else this.titleScroll += dt * 9;
  const s = sim?.state;
  const theme = s ? worldNodeById(s.actNode).theme : 'forest';
  if (theme !== this.currentTheme) {
   this.currentTheme = theme;
   const terrainKey = theme === 'forest' ? (this.previewPack && this.textures.exists('pack-terrain') ? 'pack-terrain' : 'terrain') : `terrain-${theme}`;
   if (this.textures.exists(terrainKey)) this.ground.setTexture(terrainKey);
   const tint = themeTints[theme];
   for (const prop of this.scenery) prop.image.setTint(tint);
  }
  if (s?.status === 'victory' || s?.status === 'gameover' || (s?.status === 'crossroad' && s.effects.some(e => e.kind === 'boss-death'))) this.endFxTime += dt;
  else if (s?.status === 'running') this.endFxTime = 0;
  const scroll = s?.scroll ?? this.titleScroll; this.ground.tilePositionY = -scroll;
  for (const prop of this.scenery) { const y = ((prop.y + scroll) % 1240 + 1240) % 1240 - 175; prop.image.setPosition(prop.x, y).setDepth(50 + y); }
  this.shadows.clear(); this.groundFx.clear(); this.hazardFx.clear(); this.fx.clear();
  if ((theme === 'swamp' || theme === 'canyon') && !this.reducedMotion.matches) {
   const wet = theme === 'swamp';
   for (let i = 0; i < 24; i++) {
    const t = this.enemyClock + i * 13;
    const x = wet ? (i % 2 ? 370 : 62) + Math.sin(t * .7) * 53 : (i * 83 + this.enemyClock * 68) % 450;
    const y = (i * 137 + scroll * .55 + 17 * Math.cos(t) + 30) % 800 - 16;
    if (wet && i % 4 === 0) this.groundFx.fillStyle(0xb5ffe7, .09).fillEllipse(x, y, 180, 19);
    this.groundFx.fillStyle(wet ? 0xd1ff74 : 0xfff1a6, .52 + .36 * Math.sin(t * 3)).fillRect(x,y,wet ? 3 : 10,2);
   }
  }
  if (!this.reducedMotion.matches && (theme === 'ruins' || theme === 'citadel' || theme === 'caldera')) {
   renderFinalRegionMotes(this.groundFx, theme, this.enemyClock, scroll);
  }
  const defeated = s?.status === 'gameover';
  const p = s?.player ?? { x: 216, y: 480, invincible: 0, facing: 0, shield: 0 };
  const motion = s && this.previewPack === 'mini' ? this.miniMotion(s) : undefined;
  const facingLeft = motion?.left ?? Math.cos(p.facing) < -.2;
  const moving = (s?.status === 'running' || s?.status === 'crossroad') && Math.hypot(this.controls.direction().x, this.controls.direction().y) > .01;
  const fall = defeated ? 1 - Math.pow(1 - clamp(this.endFxTime / .36, 0, 1), 3) : 0;
  const bob = defeated || motion ? 0 : moving ? Math.sin(this.clock * 18) * 1.5 : Math.sin(this.clock * 2) * .7;
  const art = s ? motion ?? { key: `field-${s.hero}`, frame: undefined } : this.titleHeroArt('warrior');
  if (this.hero.texture.key !== art.key || (art.frame !== undefined && Number(this.hero.frame.name) !== art.frame)) {
   this.hero.setTexture(art.key, art.frame).setOrigin(this.heroOrigin(this.hero), 1);
  }
  this.hero.setTint(defeated ? 0xd7b3a5 : s?.evolved ? 0xffe9a8 : 0xffffff);
  this.hero.setPosition(p.x, p.y + bob + fall * 5).setDepth(100 + p.y).setScale(facingLeft ? -heroScale : heroScale, heroScale)
   .setAngle((facingLeft ? -1 : 1) * 82 * fall).setAlpha(!defeated && s?.status !== 'crossroad' && p.invincible > 0 && Math.sin(this.clock * 40) > 0 ? .4 : 1);
  this.heroShadow(this.hero, p.y, fall);
  this.companions.forEach((image, i) => {
   image.setVisible(!s);
   if (s) return;
   const groundY = 530 + i * 12;
   image.y = groundY + Math.sin(this.clock * 2 + i) * .8;
   image.setDepth(100 + image.y);
   this.heroShadow(image, groundY);
  });
  this.renderWardenFall(s);
  this.renderCrossroad(s);
  if (s) {
   this.renderEnemies(s); this.renderShots(s); this.renderHazards(s); this.renderPickups(s); this.renderEffects(s);
   if (this.wardenSweep) {
    const { from, angle, time } = this.wardenSweep;
    const opacity = 1 - (this.enemyClock + this.endFxTime - time) / .2;
    if (opacity > 0) renderWardenSweep(this.hazardFx, from, angle, opacity, this.reducedMotion.matches);
    else this.wardenSweep = undefined;
   }
   this.opening?.draw(this.fx, s, this.clock + this.endFxTime, this.combatEffectsEnabled && !this.reducedMotion.matches);
   if (s.moonString && !defeated) {
    const {interval,ticks,halfWidth} = effects.forkShot;
    drawMoonString(this.fx,p,s.moonString.anchor,s.moonString.elapsed,interval*ticks,halfWidth,this.reducedMotion.matches);
   }
   if (s.meteorShower && !defeated) renderMeteorShower(this.fx, s.meteorShower.elapsed);
   if (s.status !== 'crossroad' && p.shield) renderShield(this.fx, p.x, p.y - 12, SKILLS.shield.radius, .9);
   if (s.status !== 'crossroad' && s.skills.windWard) renderWindWard(this.groundFx, p.x, p.y, WIND_WARD.radius[s.skills.windWard - 1], this.clock);
   if (s.status !== 'crossroad' && s.skills.frost) {
    const radius = FROST_AURA.radius[s.skills.frost - 1];
    renderFrostAura(this.groundFx, p.x, p.y, radius, this.clock);
   }
  }
  else { this.actors.trim(0); this.shots.trim(0); for (const label of this.labels) label.setVisible(false); }
  // Small drifting spores are bounded and deterministic, rather than particle emitters.
  for (let i = 0; i < 17; i++) { const x = ((i * 107 + Math.sin(this.clock * .6 + i) * 18) % 430 + 430) % 430, y = (i * 61 + this.clock * (6 + i % 4)) % 768; this.fx.fillStyle(0xf5dca0, .15 + (Math.sin(this.clock * 1.3 + i) + 1) * .15); this.fx.fillRect(x, y, 2, 2); }
  if (s?.status === 'running') {
   for (const e of s.enemies) if (isBoss(e.kind) && !this.announcedBosses.has(e.id)) { this.announcedBosses.add(e.id); this.audio.boss(this.storybook && !e.bossStyle && e.middleWave === MIDDLE_BOSS_WAVES[0].at); }
  }
  this.renderJoystick(s); this.audio.syncMusic(s?.status, s?.finalSpawned, theme); this.onFrame?.(s, this.endFxTime);
 }
 private miniMotion(s: RunState) {
  if (s.status === 'gameover' || s.status === 'victory') return;
  const key = 'mini-motion-' + s.hero;
  if (!this.textures.exists(key)) return;
  const strike = this.miniStrike;
  const attackTime = strike ? this.clock - strike.time : Infinity;
  const striking = !!strike && attackTime < .27;
  if (!striking && !this.miniIsWalking) return;
  const angle = striking ? strike.angle : s.player.facing;
  const x = Math.cos(angle), y = Math.sin(angle);
  const row = Math.abs(x) >= Math.abs(y) ? 0 : y > 0 ? 1 : 2;
  const column = striking ? 4 + Math.floor(attackTime / .09) : Math.floor(this.miniWalkTime * 11) % 4;
  return { key, frame: row * 7 + column, left: row === 0 && x < 0 };
 }
 private titleHeroArt(hero: RunState['hero']) {
  const motionKey = `mini-motion-${hero}`;
  return this.previewPack === 'mini' && this.textures.exists(motionKey)
   ? { key: motionKey, frame: hero === 'warrior' ? 7 : 0 }
   : { key: `field-${hero}`, frame: undefined };
 }
 private addTitleHero(x: number, y: number, hero: RunState['hero']) {
  const { key, frame } = this.titleHeroArt(hero);
  const image = this.add.image(x, y, key, frame);
  return image.setScale(heroScale).setOrigin(this.heroOrigin(image), 1);
 }
 private heroOrigin(image: Phaser.GameObjects.Image) {
  return this.previewPack && this.textures.exists('pack-warrior') ? .5 : heroPivotX / image.width;
 }
 private heroShadow(image: Phaser.GameObjects.Image, groundY: number, fall = 0) {
  const direction = image.scaleX < 0 ? -1 : 1;
  this.shadow(image.x + direction * fall * 12, groundY + 1 + fall * 4, 10 + fall * 12, 4 + fall * 2);
 }
 private shadow(x: number, y: number, w: number, h: number) {
  const g = this.shadows.fillStyle(0x34475d, .26).beginPath().moveTo(x + w, y);
  for (let i = 1; i < shadowOutline.length; i++) {
   const point = shadowOutline[i];
   g.lineTo(x + point.x * w, y + point.y * h);
  }
  g.lineTo(x + w, y).fillPath();
 }
 protected miniActorPose(e: Enemy, s: RunState, useBossSheet = true) {
  const frozen = !isBoss(e.kind) && (e.chilledUntil ?? 0) > s.elapsed;
  const pose = miniEnemyPose(e, s.player, frozen ? 0 : this.enemyClock, frozen ? undefined : this.enemyAttacks.get(e));
  if (regionalBoss(e.bossStyle)) {
   const style=e.bossStyle, scale=e.kind==='warden' ? 3 : 2;
   const {frame,flip,lift}=this.bossMotion.sample(e,style,s.player.x,this.enemyClock,this.reducedMotion.matches);
   const headHeight=(style==='krag'?35:34)*scale;
   return { ...pose, frame, flip, texture:'region-'+style, lift:-lift-2, originY:bossFootOrigin, headHeight, scale };
  }
  if (useBossSheet && (e.kind === 'boss' || e.kind === 'briar' || e.kind === 'warden')) {
   const sheet = e.bossStyle ? bossStyleSheets[e.bossStyle] : bossSheets[e.kind];
   if (sheet.flipAim) {
    const aimX = e.phase === 'warn' || e.phase === 'dash' ? e.aim.x : (e.entryTarget ?? s.player).x - e.x;
    pose.flip = aimX < 0;
   }
   return { ...pose, texture: sheet.key, frame: pose.frame % 21, scale: 2, originY: sheet.foot, headHeight: sheet.head };
  }
  const theme = worldNodeById(s.actNode).theme;
  if (theme !== 'forest' && e.kind in regionalArt[theme]) {
   const frame = e.rootPillar ? (e.regionalMove ? 4 : 0) : e.regionalMove ? (e.regionalMove.elapsed < e.regionalMove.windup ? 4 : 5) : pose.frame % 7;
   return { ...pose, frame, texture: theme + '-' + e.kind, flip: e.x > s.player.x,
    lift: 0, scale: pose.scale, originY: .95, headHeight: 16 * pose.scale };
  }
  return { ...pose, texture: miniEnemyTexture, originY: 22 / 24, headHeight: 16 * pose.scale };
 }
 private recordEnemyFall(enemy: Enemy) {
  const oldest = this.falls.keys().next().value;
  if (this.falls.size >= 12 && oldest) this.falls.delete(oldest);
  this.falls.set(enemy, this.clock);
 }
 private renderEnemies(s: RunState) {
  const frostRank = (s.skills.frost ?? 0) - 1;
  const auraSlow = frostSlow(FROST_AURA, frostRank + 1, s.act);
  const actors = s.enemies.filter(enemy => enemy.hp > 0);
  const slideSeconds = .32;
  for (const [enemy, shove] of this.shoves) {
   if (this.enemyClock - shove.start >= slideSeconds) this.shoves.delete(enemy);
   else if (enemy.hp <= 0) actors.push(enemy);
  }
  const effectTime = this.clock + this.endFxTime;
  for (const [enemy, start] of this.falls) {
   if (effectTime - start >= enemyDefeatDuration(enemy) || this.reducedMotion.matches) this.falls.delete(enemy);
   else if (!this.shoves.has(enemy)) actors.push(enemy);
  }
  actors.forEach((e, i) => {
   const shove = this.shoves.get(e);
   let x = e.x, y = e.y, lift = 0, opacity = e.hitFlash > 0 ? .82 : 1;
   const fallStart = this.falls.get(e);
   const flash = !this.reducedMotion.matches && effectTime - (this.flashes.get(e) ?? -Infinity) < .08;
   if (shove) {
    const t = clamp((this.enemyClock - shove.start) / slideSeconds, 0, 1);
    const travel = 1 - (1 - t) ** 2;
    const end = e.hp > 0 ? e : shove.to;
    x = shove.from.x + (end.x - shove.from.x) * travel;
    y = shove.from.y + (end.y - shove.from.y) * travel;
    lift = 8 * Math.sin(Math.PI * t);
    opacity = e.hp > 0 ? 1 : Math.min(1, (1 - t) * 2);
   }
   if (e.rootPillar && e.hp > 0) drawRootPillar(this.hazardFx,e);
   const move = e.regionalMove;
   let compress = 0;
   if (move && e.hp > 0 && move.kind !== 'leap' && move.kind !== 'burrow') {
    renderFinalRegionTell(this.hazardFx, e, move, e.radius + W.playerRadius);
    if (move.kind === 'rush' && move.elapsed <= move.windup) compress = .28 * move.elapsed / move.windup;
   } else if (move && e.hp > 0) {
    const leap = move.kind === 'leap';
    const progress = clamp((move.elapsed - move.windup) / move.travel, 0, 1);
    const arc = Math.sin(progress * Math.PI);
    const t = move.elapsed / (move.travel + move.windup);
    const { x: tx, y: ty } = move.target;
    const color = leap ? 0xb6ff64 : 0xff9b38;
    const g = this.hazardFx;
    g.fillStyle(0x401c35, .38).fillCircle(tx, ty, 22);
    g.lineStyle(3, 0x56243b, .9).strokeCircle(tx, ty, 22);
    g.lineStyle(2, color).strokeCircle(tx, ty, 22);
    const ring = 22 + 20 * (1 - t);
    g.lineStyle(2, 0xfff3db, .95).strokeCircle(tx, ty, ring);
    for (const side of [-1,1]) {
     const tip = tx + side * (ring + 3);
     const base = tip + side * 9;
     g.fillStyle(0x56243b, 1).fillTriangle(tip - side * 3, ty, base + side, ty - 8, base + side, ty + 8);
     g.fillStyle(color, 1).fillTriangle(tip, ty, base, ty - 5, base, ty + 5);
    }
    compress = progress === 0 ? .35 * move.elapsed / move.windup : 0;
    if (leap) lift += arc * (this.reducedMotion.matches ? 10 : 35);
    else if (progress > 0) {
     compress = Math.min(.83, arc * 2);
     opacity *= 1 - compress * .8;
     g.fillStyle(0x743535, .7).fillEllipse(x, y + 5, 32, 9);
     for (let j=0;j<5;j++) {
      const angle = j * 1.26 + progress * 4;
      g.fillStyle(j%2 ? 0xffde83 : 0xb45737).fillRect(x + 15*Math.cos(angle),y + 7*Math.sin(angle),5,4);
     }
    }
   }
   const pose = this.miniEnemies || s.act > 1 ? this.miniActorPose(e, s) : undefined;
   if (regionalBoss(e.bossStyle) && pose && e.hp>0) {
    drawBossArt(this.hazardFx,e,e.bossStyle,this.reducedMotion.matches ? 0 : this.enemyClock,lift-pose.lift);
   }
   const texture = pose?.texture ?? (this.storybook && !e.bossStyle && e.middleWave === MIDDLE_BOSS_WAVES[0].at ? 'storybook-grorm' : e.kind);
   const image = this.actors.at(i, texture);
   if (pose) {
    if (Number(image.frame.name) !== pose.frame) image.setFrame(pose.frame);
    image.setOrigin(.5, pose.originY).setPosition(x, y + 8 + pose.lift - lift)
     .setScale(pose.scale * (1 + compress * .25), pose.scale * (1 - compress)).setFlipX(pose.flip);
   } else {
    const bob = s.timeStopRemaining > 0 || (!isBoss(e.kind) && (e.chilledUntil ?? 0) > s.elapsed) ? 0 : Math.sin(this.clock * (e.kind === 'bat' ? 15 : 7) + e.seed) * (e.kind === 'bat' ? 4 : 1);
    image.setPosition(x, y + bob - lift).setOrigin(.5, .8).setScale(isBoss(e.kind) ? 2.9 : e.elite ? 2.6 : 2.2).setFlipX(e.x > s.player.x);
   }
   const hit = this.enemyHits.get(e);
   const boss = isBoss(e.kind);
   if (hit) {
    const age = this.clock - hit.start + this.endFxTime;
    const hold = hit.heavy ? .033 : 0;
    const duration = hit.heavy ? heavyHitDuration : .105;
    if (age >= duration) this.enemyHits.delete(e);
    else {
     const recoil = (1 - clamp((age - hold) / (duration - hold), 0, 1)) ** 2;
     const travel = shove ? 0 : recoil * (boss ? (hit.heavy ? 4 : 2) : (hit.heavy ? 9 : 5));
     const squash = recoil * (hit.heavy ? (boss ? .065 : .13) : .04);
     image.setPosition(image.x + Math.cos(hit.angle) * travel, image.y + Math.sin(hit.angle) * travel * .75)
      .setScale(image.scaleX * (1 + squash * .65), image.scaleY * (1 - squash));
    }
   }
   image.setDepth(100 + y).setTintMode(flash ? Phaser.TintModes.FILL : Phaser.TintModes.MULTIPLY)
    .setTint(flash ? 0xfff7df : s.timeStopRemaining > 0 ? 0xb7e2ff : e.hitFlash > 0 ? 0xffffff : e.elite ? 0xffdc98 : 0xffffff);
   if (fallStart !== undefined) {
    this.renderEnemyFall(image, e, (effectTime - fallStart) / enemyDefeatDuration(e));
    return;
   }
   if (e.gravityPull && !this.reducedMotion.matches) {
    const { from, to } = e.gravityPull;
    const dx = to.x - from.x, dy = to.y - from.y, length = Math.hypot(dx, dy);
    if (length > 1) {
     this.fx.lineStyle(2.5, 0x9771e0, .57).lineBetween(x - dx / length * 15, y - 10 - dy / length * 15, x, y - 10);
     this.fx.lineStyle(1, 0xe7ccff, .83).lineBetween(x, y - 10, x + dx / length * 7, y - 10 + dy / length * 7);
    }
   }
   if ((e.chilledUntil ?? 0)>s.elapsed) {
    if (!flash) image.setTint(boss ? 0xbdeeff : 0x75dfff);
    this.fx.lineStyle(2,0xc6ffff,.95).strokeEllipse(x,y-lift,e.radius*2.6,8);
    for (const side of [-1,1]) {
     const cx=x+side*e.radius,cy=y-lift;
     this.fx.fillStyle(0x2ebdfa,.86).fillTriangle(cx-5,cy,cx+side*4,cy-15,cx+5,cy);
     this.fx.fillStyle(0xcfffff,.94).fillTriangle(cx,cy,cx+side*4,cy-15,cx+5,cy);
    }
   }
   if (e.chilledUntil !== undefined && !boss && !this.reducedMotion.matches) {
    const thaw = (s.elapsed - e.chilledUntil) / .21;
    if (thaw >= 0 && thaw < 1) {
     for (const side of [-1,1]) {
      const cx = x + side * (e.radius + 11 * thaw);
      const cy = y - lift - 9 - 6 * Math.sin(Math.PI * thaw) + 11 * thaw;
      this.fx.fillStyle(0xaffaff, 1 - thaw).fillTriangle(cx - 3, cy, cx + side * 3, cy - 6, cx + 3, cy + 3);
     }
    }
   }
   if (e.brand) {
    const progress=e.brand.elapsed/(effects.fire.ticks*effects.fire.interval);
    const cy=y-lift-14, r=15+Math.sin(progress*12)*2;
    this.fx.lineStyle(4,0x852637,.83).strokeCircle(x,cy,r);
    this.fx.lineStyle(2,0xffba43,1).beginPath().arc(x,cy,r,-Math.PI/2,progress*2*Math.PI-Math.PI/2).strokePath();
    for (let i=0;i<4;i++) {
     const a=i*Math.PI/2+progress*2;
     this.fx.fillStyle(0xff7537,1).fillRect(x+Math.cos(a)*r-2,cy+Math.sin(a)*r-2,5,5);
    }
    this.fx.fillStyle(0xff5526,.84).fillTriangle(x-7,cy+6,x+2,cy-11,x+7,cy+6);
    this.fx.fillStyle(0xffeb83,1).fillTriangle(x-4,cy+6,x+2,cy-5,x+4,cy+6);
   }
   if ((e.stunnedUntil ?? 0) > s.elapsed) {
    const top = y-43-lift;
    for (let j=0;j<3;j++) {
     const a = s.elapsed*6+e.seed+j*Math.PI*2/3;
     const sx=x+Math.cos(a)*10, sy=top+Math.sin(a)*3;
     this.fx.fillStyle(0x733521,1).fillCircle(sx,sy,3.4);
     this.fx.fillStyle(0xffeb78,1).fillRect(sx-1,sy-4,2,8).fillRect(sx-3,sy-1,6,2);
    }
   } else if ((e.slowedUntil ?? 0)>s.elapsed) {
    this.fx.lineStyle(2,0xffb346,.9).strokeEllipse(x,y+5-lift,18,5);
   }
   if (auraSlow > 0 && e.kind !== 'warden' &&
       (e.x - s.player.x) ** 2 + (e.y - s.player.y) ** 2 < (FROST_AURA.radius[frostRank] + e.radius) ** 2) {
    const feet = y + 6 + (pose?.lift ?? 0) - lift;
    this.fx.lineStyle(1.3, 0x247991, .73).strokeEllipse(x, feet, 13, 4);
    this.fx.fillStyle(0xbaf4ff, .83).fillTriangle(x - 2, feet, x + 2, feet, x, feet - 5);
   }
   if (flash) opacity = 1;
   image.setAlpha(opacity);
   if (regionalBoss(e.bossStyle)) {
    const footprint = 1 - clamp((lift - (pose?.lift ?? 0)) / 140, 0, .46);
    this.shadow(x, y + 5, e.radius * 1.2 * footprint, (e.kind==='warden'?9:6) * footprint);
   } else this.shadow(x, y + 5, e.radius * 1.2, 5);
   if (boss) this.renderBossHealth(e, pose ? y + 8 + pose.lift - lift - pose.headHeight - 12 : e.y - image.height * 2.9 * .8 - 12);
   else if (e.hp > 0 && e.hp < e.maxHp) {
    this.fx.fillStyle(0x172824, .8).fillRect(x - 13, y - 35 - lift, 26, 3);
    this.fx.fillStyle(e.elite ? 0xe1b46b : 0xaec17d).fillRect(x - 13, y - 35 - lift, 26 * Math.max(0, e.hp / e.maxHp), 3);
   }
   if (regionalBoss(e.bossStyle)) return;
   if (this.miniEnemies) {
    renderMiniBossTell(this.hazardFx, e, Boolean(this.opening));
    return;
   }
   if (e.kind === 'warden') this.hazardFx.lineStyle(2, 0xd0a3e9, .6).strokeCircle(e.x, e.y - 12, e.radius + 12 + Math.sin(this.clock * 3) * 4);
   if (e.kind === 'briar' && e.phase === 'warn') this.hazardFx.lineStyle(2, 0xffcf91, .65).strokeEllipse(e.x, e.y - 3, e.radius * 2.2, e.radius);
   if (e.kind === 'warden' && e.phase === 'warn') {
    const angle = Math.atan2(e.aim.y, e.aim.x);
    const cone = [new Phaser.Math.Vector2(e.x, e.y), ...[-.42, .42].map(offset =>
     new Phaser.Math.Vector2(e.x + Math.cos(angle + offset) * 245, e.y + Math.sin(angle + offset) * 245))];
    this.hazardFx.fillStyle(0xd681b9, .2).fillPoints(cone, true);
    this.hazardFx.lineStyle(2, 0xffc8f2, .8).strokePoints(cone, true);
   } else if (e.kind === 'boss' && e.phase === 'warn') {
    const { dashSpeed, dashDuration } = BOSS_PATTERN;
    const travel = dashSpeed * dashDuration, side = { x: -e.aim.y * e.radius, y: e.aim.x * e.radius };
    const start = { x: e.x - e.aim.x * e.radius, y: e.y - e.aim.y * e.radius }, end = { x: e.x + e.aim.x * (travel + e.radius), y: e.y + e.aim.y * (travel + e.radius) };
    const lane = [new Phaser.Math.Vector2(start.x + side.x, start.y + side.y), new Phaser.Math.Vector2(end.x + side.x, end.y + side.y), new Phaser.Math.Vector2(end.x - side.x, end.y - side.y), new Phaser.Math.Vector2(start.x - side.x, start.y - side.y)];
    this.hazardFx.fillStyle(0xe58165, .2 + Math.sin(this.clock * 16) * .05).fillPoints(lane, true);
    this.hazardFx.lineStyle(2, 0xffba8f, .8).strokePoints(lane, true);
    this.hazardFx.lineStyle(1, 0xffd6a6, .7).lineBetween(e.x, e.y, end.x, end.y);
    if (texture === 'storybook-grorm') {
     for (const step of [.26, .50, .74]) {
      const x = e.x + (end.x - e.x) * step, y = e.y + (end.y - e.y) * step;
      const tipX = x + e.aim.x * 10, tipY = y + e.aim.y * 10;
      this.hazardFx.lineStyle(3, 0x9a493e, .92)
       .lineBetween(x + side.x * .31, y + side.y * .31, tipX, tipY)
       .lineBetween(x - side.x * .31, y - side.y * .31, tipX, tipY);
     }
    }
   }
  }); this.actors.trim(actors.length);
 }
 private renderEnemyFall(image: Phaser.GameObjects.Image, enemy: Enemy, progress: number) {
  const { x, y, kind, seed } = enemy;
  const squash = kind === 'slime' ? .77 : kind === 'bat' ? .35 : .62;
  image.scaleX *= kind === 'slime' ? 1 + progress * .3 : 1 - progress * .2;
  image.scaleY *= 1 - progress * squash;
  image.y += kind === 'bat' ? progress * 12 : 0;
  image.setAlpha(Math.max(0, 1 - progress * 1.5));
  const spread = Math.sqrt(progress) * (enemy.radius + 13);
  for (let i = 0; i < 6; i++) {
   const angle = seed + i * 2.399;
   const px = x + Math.cos(angle) * spread, py = y - 10 + Math.sin(angle) * spread * .55 + progress * (kind === 'skeleton' ? 11 : -8);
   this.fx.fillStyle(i % 3 ? enemyDebris[kind] ?? 0xadd48a : 0xfff5d2, (1 - progress) * .85)
    .fillRect(Math.round(px), Math.round(py), kind === 'skeleton' ? 6 : i % 2 ? 3 : 5, kind === 'skeleton' ? 2 : i % 2 ? 3 : 4);
  }
 }
 private renderWardenFall(s?: RunState) {
  const impact = (s?.status === 'victory' || s?.status === 'crossroad') ? s.effects.filter(effect => effect.kind === 'boss-death').at(-1) : undefined;
  this.fallenWarden.setVisible(impact !== undefined);
  if (!impact || !s) return;
  const style = worldNodeById(s.actNode).bossStyle;
  const sheet = regionalBoss(style) ? {key:'region-'+style,foot:bossFootOrigin} : bossStyleSheets[style] ?? bossSheets.warden;
  if ((this.miniEnemies || regionalBoss(style)) && this.fallenWarden.texture.key !== sheet.key) {
   this.fallenWarden.setTexture(sheet.key, regionalBoss(style) ? 0 : 7).setOrigin(.5, sheet.foot);
  }
  const progress = clamp(this.endFxTime / .7, 0, 1);
  const drop = progress * progress;
  const direction = impact.x > W.width / 2 ? -1 : 1;
  this.fallenWarden.setPosition(impact.x + direction * drop * 23, impact.y + (regionalBoss(style) ? 6 : this.miniEnemies ? 8 : 0) + drop * 15)
   .setDepth(99 + impact.y).setScale((regionalBoss(style) ? 3 : this.miniEnemies ? 2 : 2.9) - drop * .42).setAngle(direction * 83 * drop)
   .setTint(progress < .14 ? 0xffecbc : 0xd1a6a1).setAlpha(1 - .28 * drop);
  this.shadow(impact.x + direction * drop * 23, impact.y + 5, 34 + drop * 17, 12);
 }
 private renderCrossroad(s?: RunState) {
  const visible = s?.status === 'crossroad' || (s?.status === 'victory' && s.crossroadChoice === 'return');
  if (!visible || !s) {
   this.junction?.setVisible(false);
   for (const label of this.crossroadLabels) label.setVisible(false);
   return;
  }
  const texture = junctionTexture(this, this.currentTheme);
  if (!this.junction) this.junction = this.add.image(0,0,texture).setOrigin(0).setDepth(-9);
  if (this.junction.texture.key !== texture) this.junction.setTexture(texture);
  const dy = Math.round((crossroadArrival(s.crossroadLock)-1)*W.height);
  this.junction.setY(dy).setVisible(true);
  const branches = branchNodesFor(s.actNode);
  const pads = crossroadPads();
  const gates = branches.map((node,i) => ({
   id:node.id as string, title:node.shortName, color:parseInt(node.accent.slice(1),16),
   x:i === 0 ? pads.left.x : pads.right.x, y:pads.left.y - 36,
  }));
  gates.push({id:'return',title:'귀환 정산',color:0xffcf66,x:pads.back.x,y:pads.back.y+20});
  gates.forEach((gate,i) => {
   const back = gate.id === 'return';
   const y = gate.y + (back ? -dy : dy);
   const progress = s.crossroadChoice === gate.id ? s.crossroadProgress : 0;
   let label = this.crossroadLabels[i];
   if (!label) {
    label = this.add.text(0,0,'',{fontFamily:'sans-serif',fontSize:'21px',fontStyle:'bold',
     color:'#fff6d9',stroke:'#291f29',strokeThickness:2}).setOrigin(.5).setDepth(2200);
    this.crossroadLabels.push(label);
   }
   const show = s.status === 'crossroad' && y > -105 && y < W.height + 105;
   label.setVisible(show);
   if (!show) return;
   drawSign(this.groundFx,gate.x,y,back,gate.color,progress,this.reducedMotion.matches ? 0 : this.clock);
   label.setText(gate.title).setPosition(gate.x,y+1);
  });
 }
 private renderBossHealth(boss: Enemy, head: number) {
  if (boss.entryTarget && head < 0) return;
  const y = Math.max(3, head);
  const final = boss.kind === 'warden', width = final ? 92 : 68;
  const x = clamp(boss.x - width / 2, 3, W.width - width - 3);
  const fill = width * clamp(boss.hp / boss.maxHp, 0, 1);
  this.fx.fillStyle(0x222337, 1).fillRect(x - 2, y - 2, width + 4, 11);
  this.fx.fillStyle(final ? 0xcaa1ff : boss.kind === 'briar' ? 0x7ee5c6 : 0xffab4f, 1).fillRect(x, y, fill, 7);
  this.fx.fillStyle(0xffffff, .48).fillRect(x, y, fill, 2);
 }
 private renderEvolvedBlade({ x, y }: Projectile, angle: number) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const g = this.fx;
  g.lineStyle(7, 0x135c6c, .83).beginPath().arc(x - dx * 8, y - dy * 8, 20, angle - 1.18, angle + 1.18).strokePath();
  g.lineStyle(2.7, 0xdefde5, .98).beginPath().arc(x - dx * 8, y - dy * 8, 21, angle - 1.12, angle + 1.12).strokePath();
  const tipX = x + dx * 14, tipY = y + dy * 14;
  g.fillStyle(0xeaffd7, .92).fillTriangle(tipX, tipY, x - dx * 5 + dy * 3, y - dy * 5 - dx * 3, x - dx * 5 - dy * 3, y - dy * 5 + dx * 3);
  g.lineStyle(1.8, 0x8ee0ab, .55).lineBetween(x - dx * 4, y - dy * 4, x - dx * 31, y - dy * 31);
 }
 private renderMagicTrail(shot: Projectile, angle: number) {
  let trail = this.magicTrail.get(shot);
  if (!trail) {
   trail = [];
   this.magicTrail.set(shot, trail);
  }
  if (this.reducedMotion.matches) {
   trail.length = 0;
   renderMageShot(this.fx, shot, angle, trail);
   return;
  }
  renderMageShot(this.fx, shot, angle, trail);
  const last = trail.at(-1);
  if (!last || (shot.x - last.x) ** 2 + (shot.y - last.y) ** 2 >= 16) {
   if (trail.length >= 5) trail.shift();
   trail.push({ x: shot.x, y: shot.y });
  }
 }
 private renderShots(s: RunState) {
  s.projectiles.forEach((shot, i) => {
   const image = this.shots.at(i, shot.sprite ?? shot.kind);
   const angle = Math.atan2(shot.vy, shot.vx);
   image.setPosition(shot.x, shot.y).setDepth(1600).setRotation(angle).setScale(shot.kind === 'blade' ? 1.8 : 1.45).clearTint();
   if (shot.kind === 'enemy') {
    if (shot.sprite === 'venom' && !this.reducedMotion.matches) {
     for (let step=1;step<=3;step++) {
      const drift = Math.sin(shot.life*9+step)*3;
      const x = shot.x - Math.cos(angle)*(9+step*4) + Math.sin(angle)*drift;
      const y = shot.y - Math.sin(angle)*(9+step*4) - Math.cos(angle)*drift;
      this.fx.fillStyle(0x543060,.7).fillCircle(x,y,4-step*.6);
      this.fx.fillStyle(0xd4fa46,.9).fillCircle(x,y,3-step*.6);
     }
    }
    const rank = s.skills.windWard;
    if (rank && WIND_WARD.slow[rank - 1] > 0 && Math.hypot(shot.x - s.player.x, shot.y - s.player.y) <= WIND_WARD.radius[rank - 1]) {
     const dx = Math.cos(angle), dy = Math.sin(angle);
     for (const side of [-1, 1]) {
      const x = shot.x - dy * side * 3, y = shot.y + dx * side * 3;
      this.fx.lineStyle(1.5, 0x92f2c5, .72).lineBetween(x - 12 * dx, y - 12 * dy, x - 3 * dx, y - 3 * dy);
     }
    }
    return;
   }
   if (shot.kind === 'arrow') {
    image.setVisible(false);
    renderArrowShot(this.fx, shot, angle);
    return;
   }
   if (shot.kind === 'magic' && (this.previewPack === 'mini' || shot.evolution)) {
    image.setVisible(false);
    this.renderMagicTrail(shot, angle);
    return;
   }
   if (shot.evolution === 'blade') {
    this.renderEvolvedBlade(shot, angle);
    image.setVisible(false);
    return;
   }
   if (shot.skillShot) {
    image.setTint(0xa8ffea);
    renderSkillShot(this.fx, shot, angle);
    return;
   }
   if (this.storybookOpening(s)) {
    storybookShot(this.fx, shot, angle);
    return;
   }
   const length = 19;
   const color = shot.kind === 'magic' ? 0x795dff : 0x1badb7;
   const dx = Math.cos(angle), dy = Math.sin(angle);
   const tip = { x: shot.x + dx * 4, y: shot.y + dy * 4 };
   const tail = { x: shot.x - dx * length, y: shot.y - dy * length };
   const spread = 6;
   this.fx.fillStyle(color, .55).fillTriangle(tail.x, tail.y,
    tip.x - dy * spread, tip.y + dx * spread, tip.x + dy * spread, tip.y - dx * spread);
   this.fx.lineStyle(1.6, 0xfff5e3, .9)
    .lineBetween(shot.x - dx * length * .52, shot.y - dy * length * .52, tip.x, tip.y);
  });
  this.shots.trim(s.projectiles.length);
 }
 private strokeDashedCircle(g: Phaser.GameObjects.Graphics, x: number, y: number, radius: number, segments = 16) {
  const step = Math.PI * 2 / segments;
  for (let i = 0; i < segments; i++) {
   const a = i * step;
   g.beginPath().arc(x, y, radius, a, a + step * .55).strokePath();
  }
 }
 private renderHazards(s: RunState) {
  const ally = this.groundFx, foe = this.hazardFx;
  for (const field of s.groundFields) renderArcherField(ally, field, s.scroll, this.clock);
  for (const h of s.hazards) {
   const hostile = h.owner === 'enemy', color = hostile ? 0xd92e61 : 0x4fc3f7;
   const progress = h.fired ? 1 : clamp(1 - h.delay / (h.windup ?? .65), 0, 1);
   if (h.impactSound === 'emberBurst') {
    const alpha = h.fired ? Math.min(1,h.life/.45) : 1;
    foe.fillStyle(h.fired ? 0xff812a : 0x571833,.47*alpha).fillCircle(h.x,h.y,h.radius);
    foe.lineStyle(4,0x561932,alpha).strokeCircle(h.x,h.y,h.radius);
    foe.lineStyle(2,0xffb349,alpha).strokeCircle(h.x,h.y,h.radius);
    foe.lineStyle(3,0xffed91,alpha).strokeCircle(h.x,h.y,h.radius*progress);
    for (let i=0;i<7;i++) {
     const a=i*2*Math.PI/7, r=h.radius*(h.fired ? 1-alpha : .87);
     const x=h.x+r*Math.cos(a),y=h.y+r*Math.sin(a);
     foe.fillStyle(0xffe972,alpha).fillTriangle(x-3,y+2,x+3,y+2,x+2,y-8);
    }
    continue;
   }
   if (h.kind === 'poison') {
    renderPoisonPool(foe,h,progress,this.reducedMotion.matches);
    continue;
   }
   if (!hostile && h.kind === 'rain') {
    const waves = effects.rain.waves;
    renderArrowRain(ally, this.fx, h, progress, waves - (h.wavesLeft ?? 1));
    continue;
   }
   if ((this.miniEnemies || h.kind === 'vines') && hostile && renderMiniBossHazard(foe, h, progress, this.reducedMotion.matches)) continue;
   const target = hostile ? foe : ally;
   if (hostile) {
    target.fillStyle(color, h.fired ? .31 : .10 + progress * .10).fillCircle(h.x, h.y, h.radius);
    target.lineStyle(2.5, 0x652b57, .40).strokeCircle(h.x, h.y, h.radius);
    target.lineStyle(1, 0xffe2cf, .63).strokeCircle(h.x, h.y, h.radius);
   } else {
    target.fillStyle(color, h.fired ? .12 : .06 + progress * .04).fillCircle(h.x, h.y, h.radius);
    target.lineStyle(1.5, 0x9be7ff, .38);
    this.strokeDashedCircle(target, h.x, h.y, h.radius);
   }
   if (!h.fired) {
    target.lineStyle(hostile ? 2.5 : 2, color, hostile ? .72 : .48).beginPath().arc(h.x, h.y, h.radius + 3, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2).strokePath();
    if (hostile) target.lineStyle(3, 0x82274e, .92).lineBetween(h.x, h.y - 11, h.x, h.y + 2).fillStyle(0x82274e, 1).fillCircle(h.x, h.y + 8, 2);
   } else if (!hostile) {
    for (let i = 0; i < 15; i++) {
     const a = i * 2.399, radius = Math.sqrt(i / 15) * h.radius;
     const x = h.x + Math.cos(a) * radius, y = h.y + Math.sin(a) * radius;
     this.fx.lineStyle(3, i % 2 ? 0x247fa4 : 0xf3feff, .8).lineBetween(x + 13, y - 27, x, y);
    }
   }
  }
 }
 private renderPickups(s: RunState) {
  const g = this.fx;
  for (const { x, groundY, kind, toss } of s.pickups) {
   const t = toss?.progress ?? 1;
   const y = (groundY + s.scroll)*t + (toss?.from ?? 0)*(1-t);
   const lift = y - 6 - (this.reducedMotion.matches ? 0 : 192*t*(1-t));
   g.fillStyle(0x172927, .65).fillEllipse(x, y + 5, kind === 'chest' ? 43 : 28, 9);
   if (kind === 'chest') {
    g.fillStyle(0xffce63, .26).fillEllipse(x, y + 2, 66, 30);
    g.fillStyle(0x382031, 1).fillRoundedRect(x - 20, lift - 13, 40, 27, 5);
    g.fillStyle(0x9e3a38, 1).fillRoundedRect(x - 17, lift - 9, 34, 20, 3);
    g.fillStyle(0xcf6846, 1).fillRoundedRect(x - 17, lift - 10, 34, 11, 3);
    g.lineStyle(2.5, 0xffdf86, 1).strokeRoundedRect(x - 17, lift - 10, 34, 21, 3);
    g.lineBetween(x - 17, lift + 1, x + 17, lift + 1);
    g.fillStyle(0xfff0ac, 1).fillRoundedRect(x - 4, lift - 3, 8, 10, 2);
    for (let i = 0; i < 3; i++) {
     const phase = (this.clock * .85 + i / 3) % 1;
     this.drawPickupSpark(x + (i - 1) * 19, lift - 13 - phase * 22, 3 + 4 * Math.sin(phase * Math.PI), Math.sin(phase * Math.PI));
    }
   } else if (kind === 'heal') {
    g.fillStyle(0x79efb2, .27).fillCircle(x, lift, 21);
    g.fillStyle(0x1c453b, 1).fillCircle(x, lift, 13);
    g.lineStyle(2.5, 0x9ef7c6, 1).strokeCircle(x, lift, 11);
    g.fillStyle(0xf1ffea, 1).fillRect(x - 6, lift - 1.5, 12, 3).fillRect(x - 1.5, lift - 6, 3, 12);
   } else {
    g.fillStyle(0xffcd59, .27).fillCircle(x, lift, 18);
    g.fillStyle(0x633923, 1).fillCircle(x, lift, 11);
    g.fillStyle(0xecaa39, 1).fillCircle(x, lift, 8.5);
    g.lineStyle(2, 0xffe8a0, 1).strokeCircle(x, lift, 8.5);
    this.drawPickupSpark(x, lift, 5, 1);
   }
  }
 }
 private drawPickupSpark(x: number, y: number, size: number, alpha: number) {
  this.fx.fillStyle(0xfff4c9, alpha)
   .fillTriangle(x - size, y, x + size, y, x, y - size)
   .fillTriangle(x - size, y, x + size, y, x, y + size);
 }
 private renderBossDefeat(e: Effect, life: number) {
  const { x, y, color } = e;
  const g = this.fx, progress = 1 - life;
  const spread = e.radius * (1 - life * life);
  if (this.reducedMotion.matches) {
   g.lineStyle(2, color, life * .7).strokeEllipse(x, y + 7, e.radius * .6, e.radius * .23);
   return;
  }
  switch (e.bossMinute) {
   case 4:
    for (const side of [-1, 1]) {
     const sx = x + side * spread * .5;
     g.lineStyle(3, color, life * .9).lineBetween(sx, y, sx + side * spread * .48, y - spread * .22);
     g.lineStyle(1.5, 0xf0fbff, life).lineBetween(sx, y + 4, sx + side * spread * .4, y + spread * .2);
    }
    break;
   case 6:
    for (let i = 0; i < 10; i++) {
     const angle = i * 2.399 + progress;
     g.fillStyle(i % 2 ? color : 0xf0ffd0, life).fillEllipse(x + Math.cos(angle) * spread * .68, y + Math.sin(angle) * spread * .35 - progress * 38, 4, 9);
    }
    g.lineStyle(2, color, life).strokeEllipse(x, y + 8, spread * 1.5, spread * .53);
    break;
   case 8:
    for (let i = 0; i < 12; i++) {
     const angle = i * Math.PI / 6 + progress * .6, dist = spread * (.38 + i % 3 * .2);
     this.drawPickupSpark(x + Math.cos(angle) * dist, y + Math.sin(angle) * dist * .7, (3 + i % 3) * life, life);
    }
    g.lineStyle(2, color, life).strokeCircle(x, y, spread * .52);
    g.lineStyle(1.5, 0xc2edfa, life * .8).strokeEllipse(x, y, spread * 1.7, spread * .65);
    break;
   case 10:
    g.fillStyle(color, life * .2).fillEllipse(x, y - spread * .18, spread * 1.07, spread * 1.72);
    g.lineStyle(4, 0xe6c4ff, life).strokeEllipse(x, y + 9, spread * 1.8, spread * .55);
    g.lineStyle(2, color, life * .72).strokeEllipse(x, y + 9, spread * 1.27, spread * .37);
    for (let i = 0; i < 18; i++) {
     const a = i * 2.399, r = spread * (.28 + i % 7 * .085);
     const sx = x + Math.cos(a) * r, sy = y + Math.sin(a) * r * .56 - progress * 65;
     g.fillStyle(i % 2 ? color : 0xffe7d0, life).fillRect(sx, sy, 3, 6 + i % 4);
    }
    break;
   default:
    g.fillStyle(color, life * life * .2).fillCircle(x, y, spread);
    g.lineStyle(3, 0xffecd1, life).strokeCircle(x, y, spread);
    for (let i = 0; i < 10; i++) {
     const a = i * 2.399;
     g.fillStyle(color, life).fillRect(x + Math.cos(a) * spread * .67, y + Math.sin(a) * spread * .68 - progress * 20, 4, 4);
    }
  }
 }
 private renderEffects(s: RunState) {
  let labelIndex = 0;
  const polished = this.combatEffectsEnabled;
  for (const e of s.effects) {
   const remaining = e.life - this.endFxTime;
   if (remaining <= 0) continue;
   const f = remaining / e.duration, progress = 1 - f, g = this.fx;
   if (e.kind === 'boss-death') {
    this.renderBossDefeat(e, f);
    continue;
   }
   if (e.kind === 'chestPickup') {
    const radius = 14 + e.radius * (1 - f * f);
    if (this.storybookOpening(s)) {
     g.lineStyle(1.5, 0xfff4bc, f * .85).strokeEllipse(e.x, e.y, radius * 1.56, radius * .70);
     for (let i = 0; i < 5; i++) {
      const angle = i * 2.4;
      this.drawPickupSpark(e.x + Math.cos(angle) * radius * .52, e.y + Math.sin(angle) * radius * .26 - 18 * progress, 6 * f, f);
     }
    }
    g.fillStyle(e.color, f * .2).fillEllipse(e.x, e.y, radius * 2, radius);
    g.lineStyle(3, e.color, f).strokeEllipse(e.x, e.y, radius * 2, radius);
    for (let i = 0; i < 10; i++) {
     const angle = i * Math.PI / 5;
     const x = e.x + Math.cos(angle) * radius, y = e.y + Math.sin(angle) * radius * .65 - progress * 25;
     this.drawPickupSpark(x, y, (4 + i % 3) * f, f);
    }
    continue;
   }
   if (e.kind === 'text') {
    if (labelIndex >= 32) continue;
    let label = this.labels[labelIndex++];
    if (!label) {
     label = this.add.text(0, 0, '', { fontFamily: 'monospace', fontSize: '17px', color: '#fff0cd', stroke: '#27372c', strokeThickness: 3, fontStyle: 'bold' }).setOrigin(.5).setDepth(2100);
     this.labels.push(label);
    }
    const text = this.opening ? this.opening.formatWorldText(e.text) : (e.text ?? '');
    const chestGold = Boolean(this.opening && e.text?.startsWith('중간보스 보물 · '));
    const evolveText = Boolean(e.text?.startsWith('★ '));
    const critical = e.color === 0xffcc29;
    const color = critical ? '#ffd348' : e.text === '회피' ? '#ff595e' : chestGold || evolveText ? '#ffea94' : '#fff0cd';
    // Phaser redraws and uploads the text texture even when setColor receives the same value.
    if (label.style.color !== color) label.setColor(color);
    label.setFontSize(critical ? 25 : chestGold ? 21 : evolveText ? 19 : 17)
     .setText(text).setPosition(e.x, e.y - progress * 27).setAlpha(Math.min(1, f * 2)).setVisible(true);
    continue;
   }
   if (e.id > this.lastEffect && e.kind === 'hit' && s.status !== 'gameover' && s.status !== 'victory') {
    if (e.color === 0xf2937e) { if (!polished) this.audio.hurt(); }
    else this.audio.hit();
   }
   if (e.kind === 'death' && polished && !this.reducedMotion.matches) continue;
   if (renderSkillEffect(g, e, f)) continue;
   g.lineStyle(2, e.color, f);
   if (e.kind === 'slash') {
    if (this.previewPack === 'mini') {
     renderSwordCut(g, e, f);
     continue;
    }
    if (this.storybookOpening(s)) {
     storybookSlash(g, e, f);
     continue;
    }
    const span = e.halfAngle ?? Math.PI / 4;
    const radius = e.radius * (.85 + progress * .15);
    const segments = 18;
    const inner = (angle: number) => radius - 10 * Math.max(0, 1 - Math.abs(angle - e.angle) / span) * f;
    g.fillStyle(e.color, f * .82);
    for (let i = 0; i < segments; i++) {
     const a = e.angle - span + i / segments * span * 2;
     const b = e.angle - span + (i + 1) / segments * span * 2;
     const ax = Math.cos(a), ay = Math.sin(a), bx = Math.cos(b), by = Math.sin(b);
     g.fillTriangle(e.x + ax * radius, e.y + ay * radius, e.x + bx * radius, e.y + by * radius,
      e.x + ax * inner(a), e.y + ay * inner(a));
     g.fillTriangle(e.x + ax * inner(a), e.y + ay * inner(a), e.x + bx * radius, e.y + by * radius,
      e.x + bx * inner(b), e.y + by * inner(b));
    }
    g.lineStyle(2.5, 0xfff9e9, f).beginPath()
     .arc(e.x, e.y, radius, e.angle - span, e.angle + span).strokePath();
    g.lineStyle(1.5, 0x994e27, f * .65).beginPath()
     .arc(e.x, e.y, radius - 5, e.angle - span * .76, e.angle + span * .76).strokePath();
   }
   else if (e.kind === 'crystal') {
    g.lineStyle(2, 0xfff5ef, f * .72).strokeCircle(e.x, e.y, 4 + e.radius * progress);
    for (let i = 0; i < 7; i++) {
     const angle = i * 2.399, x = e.x + Math.cos(angle) * e.radius * progress, y = e.y + Math.sin(angle) * e.radius * progress;
     g.fillStyle(i % 2 ? e.color : 0xfff1ff, f).fillTriangle(x, y - 8, x + 4, y, x - 3, y + 4);
    }
   }
   else if (e.kind === 'ring') {
    const reach = e.radius * (.7 + progress * .3);
    g.lineStyle(1.3, e.color, f * .64).strokeCircle(e.x, e.y, reach);
    if (!this.reducedMotion.matches) {
     for (let i = 0; i < 4; i++) {
      const angle = i * Math.PI / 2 + .23;
      g.lineStyle(1.8, e.color, f * .68).beginPath()
       .arc(e.x, e.y, reach - 2, angle, angle + .34).strokePath();
     }
    }
   }
   else { for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.fillStyle(e.color, f).fillRect(e.x + Math.cos(a) * e.radius * progress, e.y + Math.sin(a) * e.radius * progress, 3, 3); } }
  }
  this.lastEffect = s.effects.reduce((max, e) => Math.max(max, e.id), this.lastEffect); for (let i = labelIndex; i < this.labels.length; i++) this.labels[i].setVisible(false);
 }
 private renderJoystick(s?: RunState) {
  const g = this.joystick; g.clear(); if (!this.controls.dragging || (s?.status !== 'running' && s?.status !== 'crossroad')) return;
  const c = this.controls.center, t = this.controls.thumb, dx = t.x - c.x, dy = t.y - c.y, len = Math.hypot(dx, dy), factor = Math.min(1, W.joystickRadius / (len || 1));
  g.fillStyle(0x172b28, .18).fillCircle(c.x, c.y, W.joystickRadius); g.lineStyle(1, 0xe5e8cd, .32).strokeCircle(c.x, c.y, W.joystickRadius); g.fillStyle(0xe5e8cd, .34).fillCircle(c.x + dx * factor, c.y + dy * factor, 18); g.lineStyle(1, 0xf8eed2, .4).strokeCircle(c.x + dx * factor, c.y + dy * factor, 18);
 }
}
