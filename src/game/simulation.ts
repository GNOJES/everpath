import { advanceBossCast, finaleMovement, finaleStrike, planBossCast, regionalBoss, type RegionalBoss } from './regional-bosses';
import { assaultLineup, assaultMove, assaultTimes, advanceRegionalMove, planRegionalMove, MOON_FAN, ROOT_RING } from './regional-enemies';
import { blastParts, frostSlow, weaponDamage, weaponHaste } from './combat-scaling';
import { BALANCE as B, WORLD as W, HEROES, EVOLUTIONS, ENEMIES, SKILLS, PERMANENT, permanentBonus, BOSS_PATTERN, PAIRED_GRORM, FIRST_GRORM, CAMPAIGN, ACT3_RESERVES, PICKUPS, TIME_STOP, FLOWER_VINES, WARDEN_ATTACKS, WARDEN_FAN, nextWardenAttack, wardenRingCount, WARRIOR_PARRY, BLAST_ARROW_AIM_RANGE, ARCHER_FIELDS, SHIELD_RECHARGE, FROST_AURA, WIND_WARD, METEOR_SHOWER, GRAVITY_WELL, warriorSweepAngle, isBoss, bossDefeats, bossDefeatMinute, enemyDefeatDuration } from './config';
import { effects, weaponRules } from './hero-balance';
import { clamp, distance, normalize, unit } from './math';
import { attackerOf, learnAttack, recordAttack, recordHurt, startReport, type Attacker, type AttackId, type CombatReport } from './combat-report';
import { availableUpgrades, rollUpgrades, utilitySkills } from './progression';
import { MIXED_WAVE_RECOVERY, spawnInterval, chooseEnemyKind, MIDDLE_BOSS_WAVES, openingProgress, regularXpScale } from './encounters';
import { archerHitLimit, attackSkillStats, warriorBlockLimit } from './skill-stats';
import { actEnemyScale, actMiddleBossSchedule, branchNodesFor, chooseActEnemyKind, chooseReinforcement, CROSSROAD_HUB, CROSSROAD_HOLD_SECONDS, CROSSROAD_TIME, CROSSROAD_TRAVEL, crossroadArrival, crossroadLane, crossroadPads, worldNodeById } from './world-map';
import { applyBlessing, applyRelic, emptyRelicStats, rollRelics } from './relics';
import type { CombatFeedback, CombatSound, DamageCause, FieldShot, GroundField, Hazard, HeroId, SaveData, RunState, Vec, EnemyKind, Enemy, Projectile, Pickup, Effect, PassiveId, RunResult, SkillId, SkillShot, RunCheckpoint, WorldNodeId, RelicId, BlessingId } from './types';
export interface SimulationOptions { singleAct?: boolean; checkpoint?: RunCheckpoint }
const SHIELD_FX_COLOR = 0x8ce6ff;
const DEADEYE_ARROW_SPEED = 1450;
let runCounter = 0;
export function createRun(hero: HeroId, save: SaveData, rank = 0, options?: SimulationOptions): RunState {
 const config = HEROES[hero], cp = options?.checkpoint;
 if (cp) {
  const node = worldNodeById(cp.actNode);
  const schedule = actMiddleBossSchedule(cp.actNode);
  return {
   runId: cp.runId, hero: cp.hero, status: 'running', elapsed: cp.elapsed, rank: cp.rank, evolved: cp.evolved,
   finalSpawned: false, rerolls: cp.rerolls, timeStopCharges: cp.timeStopCharges, timeStopRemaining: 0,
   pickups: [], scroll: 0,
   player: {
    x: W.width / 2, y: 515, hp: clamp(cp.playerHp, 1, cp.playerMaxHp), maxHp: cp.playerMaxHp,
    speed: config.speed * (1 + permanentBonus('speed', save.upgrades.speed) + cp.passives.speed * B.speedStep),
    invincible: 0, shield: cp.playerShield, facing: -Math.PI / 2,
   },
   enemies: [], projectiles: [], effects: [], hazards: [], groundFields: [],
   level: cp.level, xp: cp.xp, xpNext: cp.xpNext, kills: cp.kills, spawned: cp.spawned,
   escaped: cp.escaped, withdrawn: 0, bosses: cp.bosses, gold: cp.gold,
   weaponLevel: cp.weaponLevel, skills: { ...cp.skills }, passives: { ...cp.passives }, choices: [],
   nextBoss: schedule[0]?.at ?? Infinity,
   act: cp.act, actNode: cp.actNode, actElapsed: 0, actDuration: node.duration,
   route: [...cp.route], relics: [...cp.relics], relicChoices: [], blessings: { ...cp.blessings },
   relicStats: { ...cp.relicStats }, crossroadLock: 0, crossroadProgress: 0,
   finalBossName: node.bossName, singleAct: options?.singleAct,
  };
 }
 const maxHp = Math.round(config.hp * (1 + permanentBonus('hp', save.upgrades.hp)));
 const node = worldNodeById('forest_1');
 return { runId: `${Date.now()}-${++runCounter}-${Math.random().toString(36).slice(2)}`, hero, status: 'running', elapsed: 0, rank, evolved: false, finalSpawned: false, rerolls: save.upgrades.reroll ?? 0, timeStopCharges: clamp(save.upgrades.timeStop, 0, TIME_STOP.maxCharges), timeStopRemaining: 0, pickups: [], scroll: 0,
  player: { x: W.width / 2, y: 515, hp: maxHp, maxHp, speed: config.speed * (1 + permanentBonus('speed', save.upgrades.speed)), invincible: 0, shield: 0, facing: -Math.PI / 2 },
  enemies: [], projectiles: [], effects: [], hazards: [], groundFields: [], level: 1, xp: 0, xpNext: B.initialXp, kills: 0, spawned: 0, escaped: 0, withdrawn: 0, bosses: 0, gold: 0, weaponLevel: 1, skills: {}, passives: { power: 0, haste: 0, vitality: 0, speed: 0 }, choices: [], nextBoss: MIDDLE_BOSS_WAVES[0].at,
  act: 1, actNode: 'forest_1', actElapsed: 0, actDuration: node.duration, route: ['forest_1'], relics: [], relicChoices: [], blessings: {}, relicStats: emptyRelicStats(), crossroadLock: 0, crossroadProgress: 0, finalBossName: node.bossName, singleAct: options?.singleAct };
}
export class GameSimulation {
 readonly state: RunState;
 speedMultiplier: 1 | 2 = 1;
 onSound?: (cue: CombatSound, step?: number) => void;
 onBasicAttack?: (angle: number) => void;
 onEnemyAttack?: (enemy: Enemy) => void;
 onFeedback?: (event: CombatFeedback) => void;
 onMiddleBossDefeat?: () => void;
 onCheckpoint?: (checkpoint: RunCheckpoint) => void;
 private regularSpawns = 0; private sideSpawns = 0;
 private healDrops = 0;
 private middleWaveXpBase = new Map<number, number>();
 private nextShamanAt = 0;
 private pillarsRaised = false;
 private assaultQueue: EnemyKind[] = [];
 private nextRegionalMoveAt = 0;
 private nextScorpionAt = 0;
 private nextEmberAt = 0;
 private nextPursuerAt = 0;
 private parryTimer = 0;
 private vitalityTime = 0;
 private readonly report: CombatReport;
 private combatTime = 0;
 private relay?: { target: number; damage: number; rank: number; next: number; count: number };
 private combo?: { angle:number; halfAngle:number; radius:number; damage:number; next:number; cut:2|3 };
 private pendingKillXp: { at: number; xp: number }[] = [];
 private burnExposure = new WeakMap<Enemy, number>();
 private serial = 0; private spawnTimer = B.firstSpawn; private attackTimer = .1; private skillTimers: Record<string, number> = {}; private pendingChoices = 0; private goldRaw = 0;
 constructor(hero: HeroId, private save: SaveData, private random: () => number = Math.random, rank = 0, options?: SimulationOptions) {
  this.save = structuredClone(save);
  this.state = createRun(hero, this.save, Math.floor(clamp(rank, 0, save.challengeUnlocked)), options);
  const previous = options?.checkpoint?.report;
  this.report = previous ? structuredClone(previous) : startReport(!!options?.checkpoint);
  for (const id of HEROES[hero].skills) {
   if (this.state.skills[id] && !utilitySkills.has(id)) learnAttack(this.report, id);
  }
  if (options?.checkpoint) this.goldRaw = options.checkpoint.goldRaw;
 }
 private hasWon() { return this.state.status === 'victory' || this.state.status === 'crossroad'; }
 private get attackMultiplier() { return (1 + permanentBonus('attack', this.save.upgrades.attack)) * (1 + this.state.passives.power * B.powerStep) * (1 + this.state.relicStats.damageBonus); }
 get power() { return HEROES[this.state.hero].skillPower * this.attackMultiplier; }
 get damage() { return this.weaponDamageAt(this.state.weaponLevel, this.state.evolved); }
 weaponDamageAt(weaponLevel: number, evolved: boolean) {
  const { hero } = this.state;
  return weaponDamage(HEROES[hero].weaponDamage, this.attackMultiplier, weaponLevel, evolved, B);
 }
 get haste() { return 1 + this.state.passives.haste * B.hasteStep + this.state.relicStats.hasteBonus; }
 get weaponHaste() { return weaponHaste(this.haste, this.state.evolved, B); }
 get range() {
  const { hero, weaponLevel, evolved } = this.state;
  return HEROES[hero].range * (1 + (weaponLevel - 1) * B.weaponRangeStep) * (evolved ? B.weaponEvolutionRange : 1);
 }
 pause() { if (this.state.status === 'running') this.state.status = 'paused'; }
 resume() { if (this.state.status === 'paused') this.state.status = 'running'; }
 activateTimeStop(): boolean {
  const s = this.state;
  if (s.status !== 'running' || s.timeStopRemaining > 0 || s.timeStopCharges <= 0) return false;
  s.timeStopCharges--;
  s.timeStopRemaining = TIME_STOP.duration + (s.relics.includes('chronos_sand') ? TIME_STOP.sandBonus : 0);
  this.onSound?.('timeStop');
  return true;
 }
 update(seconds: number, direction: Vec = { x: 0, y: 0 }) {
  const s = this.state;
  const dt = clamp(seconds, 0, .05);
  if (s.status === 'crossroad') {
   this.updateCrossroad(dt, direction);
   return;
  }
  for (let step = 0; step < this.speedMultiplier && s.status === 'running'; step++) {
   const frozen = s.timeStopRemaining > 0;
   this.advance(dt, direction, frozen);
   if (frozen) s.timeStopRemaining = s.timeStopRemaining - dt > 1e-9 ? s.timeStopRemaining - dt : 0;
  }
 }
 private updateCrossroad(dt: number, direction: Vec) {
  const s = this.state, p = s.player;
  for (const effect of s.effects) effect.life -= dt;
  s.effects = s.effects.filter(e => e.life > 0);
  if (s.crossroadLock > 0) {
   const before = crossroadArrival(s.crossroadLock);
   const approach = Math.max(0, Math.min(dt, s.crossroadLock - CROSSROAD_TRAVEL));
   s.scroll += W.scrollSpeed * approach;
   s.crossroadLock = Math.max(0, s.crossroadLock - dt);
   const after = crossroadArrival(s.crossroadLock);
   s.scroll += W.height * (after - before);
   // Walk to the junction from the actual finishing position without snapping.
   const fraction = before < 1 ? (after - before) / (1 - before) : 1;
   p.x += (CROSSROAD_HUB.x - p.x) * fraction;
   p.y += (CROSSROAD_HUB.y - p.y) * fraction;
   p.facing = -Math.PI / 2;
   return;
  }
  const input = normalize(direction.x, direction.y);
  const move = Math.max(200, p.speed * (1 + s.relicStats.speedBonus)) * dt;
  const pads = crossroadPads();
  const top = pads.left.y + pads.left.halfHeight, bottom = pads.back.y - pads.back.halfHeight;
  let y = clamp(p.y + input.y * move, top - 8, bottom + 22);
  const x = p.x + input.x * move, mid = CROSSROAD_HUB.x;
  const { offset, half } = crossroadLane(y, worldNodeById(s.actNode).theme);
  const edge = offset + half - W.playerRadius;
  const inside = offset - half + W.playerRadius;
  // Stop at the tip of the median until the player steers left or right.
  if (inside > 0 && p.x === mid && x === mid) y = p.y;
  else if (inside <= 0) p.x = clamp(x, mid - edge, mid + edge);
  else if (p.x < mid || (p.x === mid && x < mid)) p.x = clamp(x, mid - edge, mid - inside);
  else p.x = clamp(x, mid + inside, mid + edge);
  p.y = y;
  if (input.x || input.y) p.facing = Math.atan2(input.y, input.x);
  const branches = branchNodesFor(s.actNode);
  const candidates = [
   { id: 'return' as const, ...pads.back },
   ...branches.map((node, i) => ({ id: node.id, ...(i === 0 ? pads.left : pads.right) })),
  ];
  const hit = candidates.find(pad => Math.abs(p.x - pad.x) <= pad.halfWidth && Math.abs(p.y - pad.y) <= pad.halfHeight);
  if (!hit) {
   s.crossroadChoice = undefined;
   s.crossroadProgress = 0;
   return;
  }
  if (s.crossroadChoice !== hit.id) {
   s.crossroadChoice = hit.id;
   s.crossroadProgress = 0;
  }
  s.crossroadProgress = Math.min(1, s.crossroadProgress + dt / CROSSROAD_HOLD_SECONDS);
  if (s.crossroadProgress >= 1 - 1e-9) this.chooseCrossroad(hit.id);
 }
 private advance(dt: number, direction: Vec, frozen: boolean) {
  this.combatTime += dt;
  this.report.seconds += dt;
  const s = this.state, p = s.player;
  const invincibilityRemaining = p.invincible - dt;
  p.invincible = invincibilityRemaining > 1e-9 ? invincibilityRemaining : 0;
  const input = normalize(direction.x, direction.y);
  const moveSpeed = p.speed * (1 + s.relicStats.speedBonus);
  p.x = clamp(p.x + input.x * moveSpeed * dt, W.margin, W.width - W.margin);
  p.y = clamp(p.y + input.y * moveSpeed * dt, W.minY, W.height - W.margin);
  if (input.x || input.y) p.facing = Math.atan2(input.y, input.x);
  if (!frozen) {
   if (s.passives.vitality > 0) {
    const interval = B.vitalityInterval[s.passives.vitality - 1];
    this.vitalityTime += dt;
    if (this.vitalityTime >= interval - 1e-9) {
     this.vitalityTime = Math.max(0, this.vitalityTime - interval);
     p.hp = Math.min(p.maxHp, p.hp + 1);
    }
   }
   const previousActTime = s.actElapsed;
   s.elapsed += dt; s.actElapsed += dt; s.scroll += W.scrollSpeed * dt;
   const actTime = s.act === 1 ? s.elapsed : s.actElapsed;
   const node = worldNodeById(s.actNode);
   const finalAt = s.act === 1 ? CAMPAIGN.finalAt : node.duration;
   if (actTime >= finalAt && !s.finalSpawned) {
    s.finalSpawned = true;
    const boss = this.spawnBossFromTop('warden', W.width / 2);
    if (boss) {
     boss.bossStyle = node.bossStyle;
     boss.bossTitle = node.bossName;
     if (s.act > 1) {
      boss.hp = boss.maxHp = ENEMIES.warden.hp * node.finalHpScale * (1 + s.rank * .35);
      boss.damage = ENEMIES.warden.damage * node.finalDamageScale;
     }
    }
    s.nextBoss = Infinity;
    this.spawnTimer = CAMPAIGN.reinforcementInterval;
    if (s.act === 1) {
     const heal = Math.min(p.maxHp - p.hp, p.maxHp * CAMPAIGN.arenaHeal * this.save.upgrades.hp / B.permanentMax);
     p.hp += heal;
     if (heal >= 1) this.effect('text', p, 0x79efb2, 0, 1, 0, `체력 +${Math.floor(heal)}`);
    }
   }
   if (s.act === 3 && !s.finalSpawned) {
    const wave = assaultTimes.findIndex(at => previousActTime < at && actTime >= at);
    if (wave >= 0) this.assaultQueue = assaultLineup(s.actNode, wave === 1);
   }
   this.spawnTimer -= dt;
   // Keep the standard countdown. A sparse finale can release its next wave early.
   const early = s.act === 3 && s.finalSpawned && actTime >= finalAt + ACT3_RESERVES.delay
    && this.sparseFinale() ? CAMPAIGN.reinforcementInterval - ACT3_RESERVES.interval : 0;
   if (this.spawnTimer <= early) {
    this.spawnWave();
    this.spawnTimer = s.act === 1 ? spawnInterval(s.elapsed) : (s.finalSpawned ? CAMPAIGN.reinforcementInterval : actEnemyScale(s.act, s.actElapsed, s.actNode).spawnInterval);
    if (s.act === 1 && s.elapsed < 120 && s.enemies.length <= 3) this.spawnTimer *= .7 + .3 * openingProgress(s.elapsed);
   }
   if (!s.finalSpawned && actTime >= s.nextBoss) this.spawnMiddleBossWave();
   this.moveEnemies(dt); if (p.hp <= 0) return;
  }
  this.collectPickups(dt);
  this.updateMeteorShower(dt);
  if (this.hasWon()) return;
  this.advanceDelayedSkills(dt);
  if (this.hasWon()) return;
  this.advanceWhirl();
  if (this.hasWon()) return;
  this.attackTimer -= dt;
  this.parryTimer -= dt;
  if (this.attackTimer <= 0) {
   if (this.basicAttack()) this.attackTimer = HEROES[s.hero].cooldown / this.weaponHaste;
  } else if (!frozen && s.hero === 'warrior' && this.parryTimer <= 0) {
   this.parryProjectile(dt);
  }
  if (this.hasWon()) return;
  for (const id of HEROES[s.hero].skills) {
   const level = s.skills[id];
   if (!level || id === 'pierce' || id === 'frost' || id === 'windWard' || (id === 'shield' && p.shield)) continue;
   this.skillTimers[id] = (this.skillTimers[id] ?? 0) - dt;
   if (this.skillTimers[id] > 0) continue;
   const stats = attackSkillStats(id, level, this.power, this.haste);
   if (this.castSkill(id, level, stats)) {
    if (id !== 'shield') this.skillTimers[id] = stats.cooldown;
    if (!this.hasWon()) this.onSound?.(id);
   }
  }
  if (this.hasWon()) return;
  this.updateGroundFields(dt);
  if (this.hasWon()) return;
  this.moveProjectiles(dt, frozen); if (this.hasWon()) return; if (p.hp <= 0) return; this.updateHazards(dt, frozen);
  for (const effect of s.effects) effect.life -= dt;
  s.effects = s.effects.filter(e => e.life > 0); s.enemies = s.enemies.filter(e => { if (e.hp <= 0) return false; const inside = e.y < W.height + 70 && e.y > -160 && e.x > -130 && e.x < W.width + 130; if (!inside) s.escaped++; return inside; });
  this.awardKillXp();
 }
 spawnEnemy(kind: EnemyKind, x: number, y: number): Enemy | undefined {
  const s = this.state;
  if (s.enemies.length >= W.maxEnemies) {
   if (!isBoss(kind)) return;
   const replace = s.enemies.findIndex(e => !isBoss(e.kind)); if (replace < 0) return;
   if (s.enemies[replace].hp > 0) s.withdrawn++; s.enemies.splice(replace, 1);
  }
  const cfg = ENEMIES[kind];
  let elite: boolean, hp: number, speed: number, damage: number;
  if (s.act === 1) {
   elite = !isBoss(kind) && s.elapsed > B.eliteAfter && this.random() < Math.min(.23, (s.elapsed - B.eliteAfter) / 1800);
   const scale = (1 + s.elapsed * B.enemyHpGrowth) * (1 + s.rank * .35);
   const openingHealth = isBoss(kind) ? 1 : .86 + .14 * openingProgress(s.elapsed);
   hp = cfg.hp * (kind === 'warden' ? 1 + s.rank * .35 : scale) * (elite ? 2.3 : 1) * openingHealth;
   speed = cfg.speed * Math.min(B.maxEnemySpeedScale, 1 + s.elapsed * B.enemySpeedGrowth);
   damage = cfg.damage * (isBoss(kind) ? 1 : .83) * (1 + s.elapsed / 600) * (elite ? 1.3 : 1);
  } else {
   const actScale = actEnemyScale(s.act, s.actElapsed, s.actNode);
   const node = worldNodeById(s.actNode);
   elite = !isBoss(kind) && this.random() < Math.min(.34, (s.act === 2 ? .14 : .20) + s.actElapsed / 2400);
   hp = cfg.hp * (kind === 'warden' ? node.finalHpScale * (1 + s.rank * .35) : actScale.hp * (1 + s.rank * .35)) * (elite ? 2.3 : 1);
   speed = cfg.speed * actScale.speed;
   if (s.actNode === 'canyon_2') {
    // Scorpions close slowly between dashes. The former ranged slot flanks on foot.
    if (kind === 'goblin') speed *= .82;
    if (kind === 'skeleton') speed *= 1.95;
   }
   if (s.actNode === 'citadel_3' && !isBoss(kind)) speed *= .9;
   if (kind === 'skeleton' && s.actNode === 'citadel_3') speed *= 1.18;
   if (kind === 'skeleton' && s.actNode === 'caldera_3') speed *= 1.65;
   damage = cfg.damage * (kind === 'warden' ? node.finalDamageScale : isBoss(kind) ? actScale.damage * .6 : .85 * actScale.damage) * (elite ? 1.3 : 1);
  }
  const enemy: Enemy = { id: ++this.serial, kind, x, y, hp, maxHp: hp, speed, damage, radius: cfg.radius * (elite ? 1.2 : 1), elite, timer: isBoss(kind) ? 3 : 1.8 + this.random(), phase: 'chase', aim: { x: 0, y: 1 }, hitFlash: 0, seed: this.random() * Math.PI * 2 };
  if (kind === 'warden') {
   const node = worldNodeById(s.actNode);
   enemy.bossStyle = node.bossStyle;
   enemy.bossTitle = node.bossName;
  }
  s.enemies.push(enemy); s.spawned++; return enemy;
 }
 private spawnMiddleBossWave() {
  const s = this.state;
  if (s.act > 1) {
   const schedule = actMiddleBossSchedule(s.actNode);
   const index = schedule.findIndex(wave => wave.at === s.nextBoss);
   const wave = schedule[index];
   if (!wave) { s.nextBoss = Infinity; return; }
   const count = wave.enemies.length;
   wave.enemies.forEach((spec, slot) => {
    const xRatio = count === 1 ? .5 : slot === 0 ? .28 : .72;
    const boss = this.spawnBossFromTop(spec.kind, W.width * xRatio);
    if (!boss) return;
    boss.bossStyle = spec.style;
    boss.bossTitle = spec.title;
    boss.hp = boss.maxHp = spec.hp * (1 + s.rank * .35);
    boss.damage = spec.damage;
    if (spec.speedScale) boss.speed *= spec.speedScale;
    boss.paired = count > 1;
    boss.timer += slot * 1.45;
    boss.middleWave = wave.at;
    boss.wardenAttack = index;
    if (spec.kind === 'briar') boss.flowerSupport = wave.enemies.slice(0, slot).some(other => other.kind === 'briar');
   });
   s.nextBoss = schedule[index + 1]?.at ?? Infinity;
   return;
  }
  const index = MIDDLE_BOSS_WAVES.findIndex(wave => wave.at === s.nextBoss);
  const wave = MIDDLE_BOSS_WAVES[index];
  if (!wave) { s.nextBoss = Infinity; return; }
  wave.enemies.forEach(({ kind, x, hp, damage }, slot) => {
   const boss = this.spawnBossFromTop(kind, W.width * x);
   if (!boss) return;
   boss.hp = boss.maxHp = hp * (1 + s.rank * .35);
   boss.damage = damage;
   boss.paired = wave.enemies.length > 1;
   boss.timer += slot * (wave.enemies.length > 2 ? 2.45 : 1.45);
   boss.middleWave = wave.at;
   if (kind === 'briar') boss.flowerSupport = wave.enemies.slice(0, slot).some(other => other.kind === 'briar');
  });
  s.nextBoss = MIDDLE_BOSS_WAVES[index + 1]?.at ?? Infinity;
 }
 private spawnBossFromTop(kind: 'boss' | 'briar' | 'warden', x: number) {
  const boss = this.spawnEnemy(kind, x, -ENEMIES[kind].radius - 16);
  if (!boss) return;
  boss.entryTarget = { x, y: kind === 'warden' ? 170 : 162 };
  return boss;
 }
 private sparseFinale(limit = ACT3_RESERVES.regularLimit) {
  let count = 0;
  for (const e of this.state.enemies) {
   if (e.hp <= 0 || e.kind === 'warden') continue;
   if (isBoss(e.kind) || ++count >= limit) return false;
  }
  return true;
 }
 private spawnWave() {
  const { elapsed, act, actElapsed, actNode, player, enemies, finalSpawned } = this.state;
  if (finalSpawned && enemies.filter(enemy => enemy.reinforcement && enemy.hp > 0).length >= CAMPAIGN.maxReinforcements) return;
  if (act === 1 && this.state.spawned === 0) {
   for (const [x, y] of [[56, 92], [94, 128], [216, 110], [338, 128], [376, 92], [146, 171], [216, 171], [286, 171]]) {
    if (this.spawnEnemy('slime', x, y)) this.regularSpawns++;
   }
   return;
  }
  const doubleChance = act === 1 ? .12 * clamp((elapsed - 90) / 30, 0, 1) : (act === 2 ? .22 : .32);
  const pair = act === 3 && finalSpawned && actElapsed >= worldNodeById(actNode).duration + ACT3_RESERVES.pressureAfter
   && this.sparseFinale(2);
  const count = finalSpawned ? (pair ? 2 : 1) : this.random() < doubleChance ? 2 : 1;
  for (let i = 0; i < count && enemies.length < W.maxEnemies; i++) {
   // Replace existing slots, retaining the normal elite roll and upper-side entries.
   if (act === 3 && !finalSpawned && this.assaultQueue.length) {
    const left = this.assaultQueue.length % 2 === 0;
    const y = this.assaultQueue.length > 2 ? 96 : 164;
    const enemy = this.spawnEnemy(this.assaultQueue.shift()!, left ? -18 : W.width + 18, y);
    if (enemy) {
     enemy.assault = true;
     enemy.entryTarget = { x:left ? 48 : W.width - 48, y:y + 16 };
     enemy.timer = 0;
     this.sideSpawns++;
     this.regularSpawns++;
    }
    continue;
   }
   let kind = finalSpawned ? chooseReinforcement(actNode, this.random())
    : act === 1 ? chooseEnemyKind(elapsed, this.random) : chooseActEnemyKind(actNode, actElapsed, this.random);
   if (kind === 'shaman') {
    const now = act === 1 ? elapsed : actElapsed;
    const onCooldown = now < this.nextShamanAt;
    if (onCooldown || enemies.some(enemy => enemy.kind === 'shaman' && enemy.hp > 0)) kind = act === 1 ? 'brute' : actNode === 'ruins_3' ? 'bat' : 'goblin';
    else this.nextShamanAt = now + (act === 1 ? 18 : 13);
   }
   const offset = this.random();
   // Count arrivals so double waves and seeded RNG cannot bias the split.
   const side = this.sideSpawns < Math.floor((this.regularSpawns + 1) * 2 / 5);
   if (side) {
    const fromLeft = this.sideSpawns % 2 === 0;
    const from = { x: fromLeft ? -18 : W.width + 18, y: 112 + offset * 64 };
    const enemy = this.spawnEnemy(kind, from.x, from.y);
    if (enemy) {
     const inset = Math.min(10, enemy.radius * .6);
     enemy.entryTarget = { x: fromLeft ? inset : W.width - inset, y: from.y + 12 };
     if (finalSpawned) enemy.reinforcement = true;
    }
    this.sideSpawns++;
   } else {
    let x = 28 + offset * (W.width - 56);
    if (distance({ x, y: -18 }, player) < 110) x = clamp(player.x + (player.x > W.width / 2 ? -155 : 155), 28, W.width - 28);
    const enemy = this.spawnEnemy(kind, x, -18);
    if (enemy && finalSpawned) enemy.reinforcement = true;
   }
   this.regularSpawns++;
  }
 }
 private moveEnemies(dt: number) {
  const s = this.state, p = s.player;
  const frostRank = (s.skills.frost ?? 0) - 1;
  const auraSlow = frostSlow(FROST_AURA, frostRank + 1, s.act);
  for (const e of s.enemies) {
   if (e.hp <= 0) continue; e.hitFlash = Math.max(0, e.hitFlash - dt);
   if (e.gravityPull) {
    const pull = e.gravityPull;
    pull.elapsed += dt;
    const progress = clamp(pull.elapsed / GRAVITY_WELL.pullDuration, 0, 1);
    const eased = progress * progress * (3 - 2 * progress);
    e.x = pull.from.x + (pull.to.x - pull.from.x) * eased;
    e.y = pull.from.y + (pull.to.y - pull.from.y) * eased;
    if (progress >= 1 - 1e-9) {
     e.x = pull.to.x; e.y = pull.to.y;
     delete e.gravityPull;
    }
    if (distance(e, p) < e.radius + W.playerRadius) this.damageEnemyContact(e);
    continue;
   }
   if ((e.stunnedUntil ?? 0) > s.elapsed) continue;
   const bossEntering = e.entryTarget !== undefined && isBoss(e.kind);
   const chilled = (e.chilledUntil ?? 0) > s.elapsed;
   if (chilled && !isBoss(e.kind)) continue;
   const chill = !chilled ? 0 : e.kind === 'warden' ? effects.pierce.finalSlow : effects.pierce.middleSlow;
   // Preserve the timing of telegraphs and committed charges. Slow the next attack.
   const committed = e.phase === 'warn' || e.phase === 'dash' || !!e.bossCast;
   if (!bossEntering) e.timer -= dt * (committed ? 1 : 1 - chill);
   let dir = unit(e, p), speed = e.speed;
   if (!isBoss(e.kind)) {
    if ((e.slowedUntil ?? 0) > s.elapsed) speed *= 1 - effects.quake.slow;
   }
   const frost = frostRank >= 0 && e.kind !== 'warden' && distance(e, p) < FROST_AURA.radius[frostRank] + e.radius
    ? auraSlow * (isBoss(e.kind) ? FROST_AURA.bossScale : 1) : 0;
   if (e.entryTarget) {
    const step = (bossEntering ? 140 : speed * (1 - frost) * 1.75) * dt;
    const remaining = distance(e, e.entryTarget);
    dir = unit(e, e.entryTarget);
    if (remaining <= step) {
     e.x = e.entryTarget.x;
     e.y = e.entryTarget.y;
     e.entryTarget = undefined;
    } else {
     e.x += dir.x * step;
     e.y += dir.y * step;
    }
    if (!bossEntering && distance(e, p) < e.radius + W.playerRadius) this.damageEnemyContact(e);
    continue;
   }
   if (e.assault) {
    delete e.assault;
    e.regionalMove = assaultMove(e, s.actNode, p);
   }
   if (e.rootPillar && !e.regionalMove && e.timer <= 0) {
    const aim = unit(p,e);
    e.regionalMove = {kind:'roots',target:{x:p.x + aim.x*86,y:p.y + aim.y*86},elapsed:0,windup:1.24,travel:0};
   }
   if (e.rootPillar && !e.regionalMove) continue;
   const scorpion = s.actNode === 'canyon_2' && e.kind === 'goblin';
   const readyAt = scorpion ? this.nextScorpionAt : this.nextPursuerAt;
   if (s.act > 1 && !e.regionalMove && s.actElapsed >= Math.max(this.nextRegionalMoveAt, readyAt)) {
    e.regionalMove = planRegionalMove(e, s.actNode, p);
    if (e.regionalMove) {
     this.nextRegionalMoveAt = s.actElapsed + (s.act === 2 ? 2.4 : s.actNode === 'ruins_3' ? 2.4 : s.actNode === 'citadel_3' ? 4.5 : 3.5);
     if (scorpion) this.nextScorpionAt = s.actElapsed + 4.8;
     else if (s.act === 2) this.nextPursuerAt = s.actElapsed + (s.actNode === 'canyon_2' ? 4.8 : 3.6);
    }
   }
   if (e.regionalMove) {
    const move = e.regionalMove;
    const done = advanceRegionalMove(e, move, dt);
    if (move.kind === 'rush' && move.elapsed > move.windup) {
     if (move.elapsed - dt <= move.windup) this.onSound?.(scorpion ? 'scorpionDash' : 'grormDash');
     if (distance(e, p) < e.radius + W.playerRadius) this.damageEnemyContact(e);
    }
    if (!done) continue;
    delete e.regionalMove;
    e.timer = 4;
    if (move.burst) {
     this.addHazard(move.target, 63, 1.1, e.damage, e, 'slam', 'emberBurst');
     this.onSound?.('emberFuse');
    }
    if (move.kind === 'volley') {
     for (const angle of MOON_FAN) this.shoot(e, move.target, 'enemy', e.damage, 155, 1, angle, undefined, 1, undefined, undefined, 'enemy-arrow');
     this.onEnemyAttack?.(e);
     this.onSound?.('enemyBow');
     e.timer = 2.65;
    } else if (move.kind === 'roots') {
     const radius = distance(move.target, p);
     this.onEnemyAttack?.(e);
     this.onSound?.('briarImpact');
     for (const r of [ROOT_RING.inner, ROOT_RING.outer]) this.effect('ring', move.target, 0xabf578, r, .34);
     if (radius >= ROOT_RING.inner && radius <= ROOT_RING.outer) this.damagePlayer(e.damage, 'ground', move.target, false, e);
    }
    if (move.kind === 'rush' || move.kind === 'roots' || move.kind === 'volley') continue;
   }
   if (regionalBoss(e.bossStyle)) {
    if (this.moveRegionalBoss(e, e.bossStyle, p, dt)) {
     if (!e.bossCast?.motion && distance(e,p) < e.radius + W.playerRadius) this.damageEnemyContact(e);
     continue;
    }
    if (e.kind === 'warden') {
     const step=finaleMovement(e.bossStyle,e,p);
     dir=step.dir;
     speed*=step.scale;
    }
   } else if (e.kind === 'warden') {
    speed *= this.moveWarden(e, p);
   } else if (e.kind === 'briar') {
    speed *= this.moveBriar(e, p);
   } else if (e.kind === 'boss') {
    if (e.phase === 'chase' && e.timer <= 0) {
     e.phase = 'warn'; e.timer = BOSS_PATTERN.windup; e.aim = dir;
     this.onSound?.('grormWarn');
     if (!e.paired && distance(e, p) > FIRST_GRORM.volleyRange) {
      for (const spread of [-.28, 0, .28]) this.shoot(e, p, 'enemy', e.damage * FIRST_GRORM.volleyDamage, FIRST_GRORM.volleySpeed, 1, spread, undefined, 1, undefined, undefined, 'grorm-orb');
      this.onSound?.('grormVolley');
     }
    }
    else if (e.phase === 'warn') {
     speed = 0;
     if (e.timer <= 0) { e.phase = 'dash'; e.timer = BOSS_PATTERN.dashDuration; this.onEnemyAttack?.(e); this.onSound?.('grormDash'); }
    }
    else if (e.phase === 'dash') {
     dir = e.aim; speed = BOSS_PATTERN.dashSpeed;
     if (e.timer <= 0) {
      const pattern = e.paired ? PAIRED_GRORM : BOSS_PATTERN;
      e.phase = 'recover'; e.timer = pattern.recover + (e.middleWave === 480 ? MIXED_WAVE_RECOVERY.wolf : 0);
      this.addHazard(e, pattern.slamRadius, BOSS_PATTERN.slamDelay, e.damage * BOSS_PATTERN.slamDamage, e, 'slam', 'grormSlam');
     }
    }
    else if (e.phase === 'recover') { speed = 0; if (e.timer <= 0) { e.phase = 'chase'; e.timer = BOSS_PATTERN.chase; } }
   } else if (s.actNode === 'swamp_2' && e.kind === 'shaman') {
    if (distance(e,p) < 200) speed = 0;
    if (e.timer <= 0 && e.y > 80) {
     if (!s.hazards.some(h => h.kind === 'poison')) {
      this.addHazard(p, 43, 1.35, e.damage, e, 'poison', 'shamanImpact');
      this.onEnemyAttack?.(e);
      this.onSound?.('shamanCast');
     }
     e.timer = 5;
    }
   } else if (s.actNode === 'swamp_2' && e.kind === 'skeleton') {
    const gap = distance(e,p);
    if (gap < 230 && gap > 115) speed = 0;
    if (e.timer <= 0 && e.y > 70 && gap > 65 && gap < 355) {
     const shot = this.shoot(e,p,'enemy',e.damage,98,1,0,undefined,1,undefined,undefined,'venom');
     if (shot) {
      this.onEnemyAttack?.(e);
      this.onSound?.('venomSpit');
     }
     e.timer = 3.8;
    }
   } else if (s.actNode === 'canyon_2' && e.kind === 'skeleton') {
    // Approach a flank first, then commit to melee even if the hero keeps moving.
    if (e.timer > 0 && distance(e,p) > 90) {
     const side = e.x < p.x ? -1 : 1;
     dir = unit(e, { x:clamp(p.x + side*136, 22, W.width-22), y:p.y });
    } else e.timer = 0;
   } else if (s.actNode === 'swamp_2' && e.kind === 'goblin') {
    // Mushrooms converge into small groups before closing the last stretch.
    if (distance(e,p) > 150) {
     const leader = s.enemies.find(other => other.id < e.id && other.kind === 'goblin' &&
      other.hp > 0 && distance(e,other) < 105 && distance(other,p) < distance(e,p));
     if (leader) dir = unit(e, {x:leader.x*.75+p.x*.25, y:leader.y*.75+p.y*.25});
    }
   } else if (s.act === 3 && e.kind === 'skeleton') {
    const gap = distance(p,e);
    if (s.actNode === 'ruins_3') {
     // Only the announced fan can fire. Other bowmen strafe while waiting.
     if (gap >= 135 && gap < 250 && e.x > 24 && e.x < W.width-24) {
      dir = { x:Math.sin(e.seed + s.elapsed*1.8)*.75, y:0 };
     }
    } else if (s.actNode === 'citadel_3') {
     // Thorn stalkers curl around the pack, then close straight in.
     if (gap > 140) {
      const side = e.seed < Math.PI ? .25 : -.25;
      dir = normalize(dir.x - side*dir.y,dir.y + side*dir.x);
     }
    } else if (e.timer <= 0 && gap < 86 && s.actElapsed >= this.nextEmberAt) {
     this.addHazard(e,72,1.1,e.damage,e,'slam','emberBurst');
     this.onEnemyAttack?.(e);
     this.onSound?.('emberFuse');
     e.timer = 4;
     this.nextEmberAt = s.actElapsed + 3.8;
    }
   } else if (s.act === 3 && e.kind === 'shaman') {
    if (distance(e,p) < 210) speed = 0;
    if (e.timer <= 0 && e.y > 80) {
     if (s.actNode === 'citadel_3') {
      for (const side of [-1,1]) {
       const spot = {x:clamp(p.x+side*96,20,W.width-20),y:p.y};
       this.addHazard(spot,33,1.4,e.damage,e,'poison',side===1?'shamanImpact':undefined);
      }
     } else if (s.actNode === 'caldera_3') {
      for (let i=-1;i<=1;i++) {
       const spot = {x:p.x+dir.x*i*64, y:p.y+dir.y*i*64};
       if (this.onScreen({...spot,radius:39})) this.addHazard(spot,39,1.32+i*.24,e.damage,e,'slam','emberBurst');
      }
     } else this.addHazard(p,46,1.45,e.damage,e,'slam','shamanImpact');
     e.timer = s.actNode === 'citadel_3' ? 7 : 5.4;
     this.onEnemyAttack?.(e);
     this.onSound?.(s.actNode === 'caldera_3' ? 'emberFuse' : 'shamanCast');
    }
   } else if (e.kind === 'shaman') {
    if (distance(e, p) < 200) speed = 0;
    if (e.timer <= 0 && e.y > 80) { this.addHazard({ ...p }, 43, 1.55, e.damage, e, 'slam', 'shamanImpact'); e.timer = 4.2; this.onEnemyAttack?.(e); this.onSound?.('shamanCast'); }
   } else if (e.kind === 'skeleton') {
    if (distance(e, p) < 220 && distance(e, p) > 140) { dir = { x: Math.sin(s.elapsed + e.seed) * .5, y: 0 }; }
    if (e.timer <= 0 && e.y > 70) {
     const fired = this.shoot(e, p, 'enemy', e.damage, 155, 1, 0, undefined, 1, undefined, undefined, 'enemy-arrow'); e.timer = 2.65;
     if (fired) {
      this.onEnemyAttack?.(e);
      this.onSound?.('enemyBow');
     }
    }
   } else if (e.kind === 'bat') { dir.x += Math.sin(s.elapsed * 5 + e.seed) * .65; dir = normalize(dir.x, dir.y); }
   speed *= (1 - frost) * (1 - chill);
   e.x += dir.x * speed * dt; e.y += (dir.y * speed + (isBoss(e.kind) ? 0 : W.enemyDrift)) * dt;
   if (e.kind === 'boss' || e.kind === 'briar') { e.x = clamp(e.x, 30, W.width - 30); e.y = clamp(e.y, 137, W.height - 60); }
   if (distance(e, p) < e.radius + W.playerRadius) this.damageEnemyContact(e);
  }
 }
 private castFlowerVines(caster: Enemy, aim: Vec) {
  const { player, hazards } = this.state;
  const vines = FLOWER_VINES;
  // Leave the longer perpendicular exit open, including when fighting at an edge.
  const horizontal = Math.abs(aim.x) > Math.abs(aim.y);
  const x = horizontal ? player.x : clamp(player.x + (player.x < W.width / 2 ? -1 : 1) * vines.offset, W.margin, W.width - W.margin);
  const y = horizontal ? clamp(player.y + (player.y < (W.minY + W.height - W.margin) / 2 ? -1 : 1) * vines.offset, W.minY, W.height - W.margin) : player.y;
  if (hazards.length < W.maxHazards) hazards.push({
   id: ++this.serial, x, y, horizontal, kind: 'vines', radius: vines.halfWidth, owner: 'enemy', attacker: attackerOf(caster),
   delay: vines.delay, windup: vines.delay, life: vines.delay + vines.duration, fired: false, damage: caster.damage * .7,
  });
 }
 private moveBriar(enemy: Enemy, player: Vec) {
  if (enemy.phase === 'warn') {
   if (enemy.timer <= 0) { enemy.phase = 'recover'; enemy.timer = 1.6; }
   return 0;
  }
  if (enemy.phase === 'recover') {
   if (enemy.timer <= 0) { enemy.phase = 'chase'; enemy.timer = 2 + (enemy.middleWave === 480 ? MIXED_WAVE_RECOVERY.ent : 0); }
   return 0;
  }
  if (enemy.timer <= 0) {
   enemy.phase = 'warn'; enemy.timer = 1.42;
   this.onSound?.('briarWarn');
   if (enemy.flowerSupport) {
    this.castFlowerVines(enemy, unit(enemy, player));
   } else {
    const side = player.x < W.width / 2 ? 1 : -1;
    this.addHazard(player, 38, 1.05, enemy.damage * .88, enemy, 'slam', 'briarImpact');
    this.addHazard({x: player.x + side * 77, y: player.y - 46}, 35, 1.42, enemy.damage * .74, enemy, 'slam', 'briarImpact');
   }
   enemy.flowerSupport = !enemy.flowerSupport;
   this.onEnemyAttack?.(enemy);
   return 0;
  }
  return distance(enemy, player) > 215 ? 1 : .18;
 }
 private raisePillars(boss: Enemy) {
  this.pillarsRaised = true;
  for (const x of [90, W.width - 90]) {
   const pillar = this.spawnEnemy('brute',x,335);
   if (!pillar) continue;
   pillar.rootPillar = true;
   pillar.elite = false;
   pillar.radius = ENEMIES.brute.radius;
   pillar.hp = pillar.maxHp = Math.round(boss.maxHp * .025);
   pillar.damage = boss.damage;
   pillar.speed = 0;
   pillar.timer = x < W.width/2 ? 1.5 : 4;
   this.effect('ring',pillar,0xabf578,36,.6);
  }
 }
 // A cast owns the boss position and collision until the last marked zone fades.
 private moveRegionalBoss(e: Enemy, style: RegionalBoss, p: Vec, dt: number) {
  const final = e.kind === 'warden';
  const enraged = final && e.hp <= e.maxHp / 2;
  if (!e.bossCast) {
   if (e.phase === 'recover') {
    if (e.timer > 0) return true;
    e.phase = 'chase';
    e.timer = !final ? 2.2 : style==='heart' ? (enraged ? .45 : .8) : (enraged ? .88 : 1.2);
   }
   if (e.timer > 0) return false;
   const s = this.state;
   const pressure = final && s.act === 3 && s.actElapsed >= worldNodeById(s.actNode).duration + ACT3_RESERVES.pressureAfter;
   e.bossCast = planBossCast(style, e, p, pressure);
   if (pressure && style === 'heart' && !this.pillarsRaised) this.raisePillars(e);
   e.wardenAttack = (e.wardenAttack ?? 0) + 1;
   e.aim = unit(e,p);
   e.phase = 'warn';
   this.onSound?.(e.bossCast.motion ? 'grormWarn' : e.bossCast.zones[0].end ? 'wardenAim' : 'briarWarn');
  }
  const cast = e.bossCast;
  const done = advanceBossCast(e,p,dt, zone => {
   if (zone === cast.zones[0]) this.onEnemyAttack?.(e);
   this.onSound?.(zone.inner ? 'wardenRing' : zone.end ? (style === 'nyx' ? 'wardenFan' : 'grormDash') : final ? 'wardenSlam' : 'briarImpact');
  }, zone => {
   const rushing = cast.motion?.kind === 'rush' && zone === cast.zones[0];
   let damage=e.damage;
   if (final) {
    if (this.state.player.invincible>0 || cast.elapsed-(cast.lastStrike??-Infinity)<finaleStrike.separation) return;
    cast.lastStrike=cast.elapsed;
    damage=Math.min(damage*finaleStrike.multiplier,this.state.player.maxHp*finaleStrike.maxHpFraction);
   }
   this.damagePlayer(damage, rushing ? 'charge' : 'ground', zone, false, e);
  });
  if (done && cast.repeatRush) {
   e.bossCast = planBossCast(style, e, p, true, true);
   e.aim = unit(e,p);
   this.onSound?.('grormWarn');
  } else if (done) {
   delete e.bossCast;
   e.phase = 'recover';
   e.timer = style === 'ignis' ? (enraged ? .25 : .5) : final ? (enraged ? .45 : .75) : 1.1;
  }
  return true;
 }
 private moveWarden(e: Enemy, player: Vec) {
  const enraged = e.hp <= e.maxHp / 2;
  if (e.phase === 'warn') {
   if (e.timer <= 0) {
    const aimAngle = Math.atan2(e.aim.y, e.aim.x);
    if (distance(e, player) <= WARDEN_FAN.radius && this.inSweep(e, player, aimAngle, WARDEN_FAN.halfAngle)) {
     this.damagePlayer(e.damage * .9, 'projectile', e, false, e);
    }
    for (let i = -2; i <= 2; i++) this.shoot(e, { x: e.x + e.aim.x, y: e.y + e.aim.y }, 'enemy', e.damage * .72, enraged ? 620 : 520, 1, i * .21, undefined, 1, undefined, undefined, 'warden-thorn');
    this.onEnemyAttack?.(e);
    this.onSound?.('wardenFan');
    e.phase = 'chase'; e.timer = enraged ? 1.35 : 1.75;
   }
   return 0;
  }
  if (e.timer <= 0) {
   const index = (e.wardenAttack ?? 0) % WARDEN_ATTACKS.length;
   const attack = nextWardenAttack(index);
   e.wardenAttack = index + 1;
   e.timer = enraged ? 1.85 : 2.35;
   if (attack === 'roots') {
    this.onSound?.('wardenRoots');
    this.addHazard(player, 51, 1.05, e.damage * 1.25, e, 'slam', 'wardenSlam');
    const offset = player.x < W.width / 2 ? 85 : -85;
    this.addHazard({ x: player.x + offset, y: player.y - 38 }, 43, 1.35, e.damage, e, 'slam', 'wardenSlam');
    if (enraged) this.addHazard({ x: player.x + offset / 2, y: player.y + 89 }, 39, 1.55, e.damage, e, 'slam', 'wardenSlam');
    this.onEnemyAttack?.(e);
   } else if (attack === 'fan') {
    e.phase = 'warn'; e.timer = enraged ? WARDEN_FAN.enragedWindup : WARDEN_FAN.windup; e.aim = unit(e, player);
    this.onSound?.('wardenAim');
    return 0;
   } else if (attack === 'ring') {
    const count = wardenRingCount(enraged);
    for (let i = 0; i < count; i++) {
     const angle = e.seed + i * 2 * Math.PI / count;
     this.shoot(e, { x: e.x + Math.cos(angle), y: e.y + Math.sin(angle) }, 'enemy', e.damage * .67, enraged ? 205 : 165, 1, 0, undefined, 1, undefined, undefined, 'warden-thorn');
    }
    this.onSound?.('wardenRing');
    if (enraged) this.addHazard(player, 41, 1.05, e.damage, e, 'slam', 'wardenSlam');
    this.onEnemyAttack?.(e);
   } else {
    this.onSound?.('wardenDiagonal');
    const step = 68, dropY = 36;
    for (const [ox, oy] of [[0, 0], [-step, -dropY], [step, dropY]]) {
     this.addHazard({ x: clamp(player.x + ox, W.margin, W.width - W.margin), y: clamp(player.y + oy, W.minY, W.height - W.margin) },
      42, .95, e.damage * 1.1, e, 'slam', 'wardenSlam', 1, 'diagonal');
    }
    for (const spread of [-.16, .16]) {
     this.shoot(e, player, 'enemy', e.damage * .72, enraged ? 310 : 260, 1, spread, undefined, 1, undefined, undefined, 'warden-thorn');
    }
    this.onEnemyAttack?.(e);
   }
  }
  return enraged ? .95 : .80;
 }
 private damageEnemyContact(enemy: Enemy) {
  // The guard belongs to the struck wolf. Dashes still connect during the guard.
  if (enemy.phase !== 'dash' && this.combatTime + 1e-9 < (enemy.contactGuardUntil ?? 0)) return;
  const vulnerable = this.state.player.invincible <= 0;
  let damage = enemy.damage;
  if (enemy.kind === 'warden' && enemy.phase === 'recover') damage *= .65;
  this.damagePlayer(damage, enemy.kind === 'boss' && enemy.phase === 'dash' ? 'charge' : 'contact', enemy, !isBoss(enemy.kind), enemy);
  if (vulnerable && this.state.player.invincible > 0 && !isBoss(enemy.kind) && enemy.kind !== 'skeleton' && enemy.kind !== 'shaman') {
   this.onEnemyAttack?.(enemy);
  }
 }
 private nearest(origin: Vec, range = Infinity, excluded = new Set<number>(), includeRadius = false, eligible?: (enemy: Enemy) => boolean): Enemy | undefined {
  let best: Enemy | undefined, min = range;
  for (const e of this.state.enemies) { if (e.hp <= 0 || excluded.has(e.id) || (eligible && !eligible(e))) continue; const d = distance(origin, e) - (includeRadius ? e.radius : 0); if (d < min) { best = e; min = d; } }
  return best;
 }
 private priorityTarget(origin: Vec, range: number, tier?: (enemy: Enemy) => number) {
  let target: Enemy | undefined, bestTier = -Infinity;
  for (const enemy of this.state.enemies) {
   if (enemy.hp <= 0 || distance(origin, enemy) > range + enemy.radius) continue;
   const currentTier = tier?.(enemy) ?? 0;
   if (!target || currentTier > bestTier || (currentTier === bestTier && enemy.hp > target.hp)) {
    target = enemy; bestTier = currentTier;
   }
  }
  return target;
 }
 private inSweep(origin: Vec, point: Vec, angle: number, halfAngle: number) {
  const dir = unit(origin, point);
  return (dir.x === 0 && dir.y === 0) || dir.x * Math.cos(angle) + dir.y * Math.sin(angle) >= Math.cos(halfAngle);
 }
 private slash(origin: Vec, radius: number, angle: number, halfAngle: number, damage: number, color: number, knockback = 0, style: 'slash' | 'whirl' | 'bash' = 'slash', cut?: 1|2|3) {
  const duration = cut ? (cut===3 ? .30 : .21) : style === 'slash' ? .24 : .42;
  const effect = this.effect(style, origin, color, radius, duration, angle, undefined, undefined, halfAngle);
  if (cut) effect.cut = cut;
  let connected = false;
  for (const enemy of [...this.state.enemies]) {
   if (enemy.hp > 0 && distance(origin, enemy) <= radius + enemy.radius && this.inSweep(origin, enemy, angle, halfAngle)) {
    const away = unit(origin, enemy);
    const travel = away.x || away.y ? away : { x: Math.cos(angle), y: Math.sin(angle) };
    const hitAngle = Math.atan2(travel.y, travel.x);
    if (style === 'slash') {
     const edge = enemy.radius * .55;
     const at = { x: enemy.x - travel.x * edge, y: enemy.y - travel.y * edge };
     this.onFeedback?.({ kind: 'strike', style: 'sword', at, angle: hitAngle, secondary: connected });
    }
    connected = true;
    const from = style === 'bash' ? { x: enemy.x, y: enemy.y } : undefined;
    this.damageEnemy(enemy, damage, 4, { angle: hitAngle, heavy: style === 'bash', maxHpRatio: from ? effects.bash.maxHpRatio : undefined }, style === 'slash' ? 'weapon' : style);
    if (knockback && !enemy.rootPillar && (enemy.hp > 0 || from) && !isBoss(enemy.kind) && this.state.timeStopRemaining <= 0) {
     const end = { x: clamp(enemy.x + travel.x * knockback, -18, W.width + 18), y: clamp(enemy.y + travel.y * knockback, -18, W.height + 35) };
     if (from) {
      this.onFeedback?.({ kind: 'shove', enemy, from, to: end });
      if (enemy.hp <= 0) continue;
      this.effect('bashImpact', from, color, 16, .42, 0, undefined, end);
     }
     if (from && enemy.regionalMove) {
      delete enemy.regionalMove;
      enemy.timer = 1;
     }
     enemy.x = end.x; enemy.y = end.y;
    }
   }
  }
 }
 // Lock direction, not position. Each stroke checks the current sector again.
 private advanceWhirl() {
  const combo = this.combo;
  while (combo && this.combatTime + 1e-9 >= combo.next) {
   const finish = combo.cut === 3;
   this.onSound?.(finish ? 'whirlFinish' : 'whirlReturn');
   this.slash(this.state.player, combo.radius, combo.angle, combo.halfAngle,
    combo.damage * (finish ? .4 : .3), finish ? 0xff9941 : 0xffc661, 0, 'whirl', combo.cut);
   if (finish || this.hasWon()) { this.combo = undefined; return; }
   combo.cut = 3;
   combo.next += effects.whirl.interval;
  }
 }
 private swordThreats(lookahead?: number) {
  const { player, projectiles } = this.state;
  const range = this.range;
  return projectiles.filter(shot => {
   if (shot.kind !== 'enemy' || shot.life <= 0 || distance(player, shot) > range + shot.radius) return false;
   if (lookahead === undefined) return true;
   const dx = player.x - shot.x, dy = player.y - shot.y;
   const speedSquared = shot.vx * shot.vx + shot.vy * shot.vy;
   if (speedSquared === 0) return false;
   const closest = clamp((dx * shot.vx + dy * shot.vy) / speedSquared, 0, Math.min(lookahead, shot.life));
   return Math.hypot(dx - shot.vx * closest, dy - shot.vy * closest) <= W.playerRadius + shot.radius;
  }).sort((a, b) => distance(player, a) - distance(player, b));
 }
 private swingSword(aim: Vec, threats: Projectile[], launchWave = true) {
  const { player, weaponLevel, evolved } = this.state;
  const angle = player.facing = Math.atan2(aim.y - player.y, aim.x - player.x);
  const halfAngle = warriorSweepAngle(weaponLevel, evolved);
  const blockLimit = warriorBlockLimit(weaponLevel, evolved);
  for (const blocked of threats.filter(shot => this.inSweep(player, shot, angle, halfAngle)).slice(0, blockLimit)) {
   blocked.life = 0;
   this.onFeedback?.({ kind: 'strike', style: 'parry', at: blocked, angle });
   this.effect('parrySpark', blocked, 0xffd982, 17, .24, angle);
   this.parryTimer = WARRIOR_PARRY.cooldown;
  }
  if (evolved) {
   this.effect('slash', player, 0x64f5e3, 42, .24, angle, undefined, undefined, halfAngle);
   if (launchWave) {
    const speed = HEROES.warrior.projectileSpeed;
    const wave = this.shoot(player, aim, 'blade', this.damage, speed, Infinity);
    if (wave) Object.assign(wave, { evolution: 'blade', life: this.range / speed, radius: 17 });
   }
  } else {
   this.slash(player, this.range, angle, halfAngle, this.damage, 0xffd067, weaponRules.warrior.knockback);
  }
  this.onBasicAttack?.(angle);
 }
 private parryProjectile(dt: number) {
  const threats = this.swordThreats(Math.min(this.attackTimer + dt, WARRIOR_PARRY.lookahead));
  if (!threats.length || this.nearest(this.state.player, this.range, new Set<number>(), true)) return;
  this.swingSword(threats[0], threats, false);
 }
 private basicAttack(): boolean {
  const s = this.state, p = s.player;
  const target = this.nearest(p, this.range, new Set<number>(), s.hero === 'warrior');
  if (s.hero === 'warrior') {
   const threats = this.swordThreats();
   const aim = target ?? threats[0];
   if (!aim) return false;
   this.swingSword(aim, threats, !!target);
  } else {
   if (!target) return false;
   const angle = p.facing = Math.atan2(target.y - p.y, target.x - p.x);
   const config = HEROES[s.hero];
   const fired = s.hero === 'mage'
    ? this.shoot(p, target, 'magic', this.damage, config.projectileSpeed, 1, 0, target.id)
    : this.shoot(p, target, 'arrow', this.damage, config.projectileSpeed, archerHitLimit(s.weaponLevel, s.evolved), 0, undefined, weaponRules.archer.pierceScale);
   if (fired) {
    if (s.evolved) fired.evolution = s.hero === 'mage' ? 'orb' : 'arrow';
    const rank = s.skills.pierce;
    if (rank && s.hero === 'archer') {
     fired.chill = {damage:attackSkillStats('pierce',rank,this.power,this.haste).damage, duration:effects.pierce.freeze[rank-1]};
    }
    this.onBasicAttack?.(angle);
   }
  }
  return true;
 }
 private shoot(from: Vec, to: Vec, kind: Projectile['kind'], damage: number, speed: number, pierce: number, spread = 0, target?: number, pierceScale = 1, skillShot?: SkillShot, field?: FieldShot, sprite?: Projectile['sprite']) {
  const s = this.state; if (s.projectiles.length >= W.maxProjectiles) return false;
  const a = Math.atan2(to.y - from.y, to.x - from.x) + spread;
  const radius = sprite === 'venom' ? 9 : kind === 'magic' ? 7 : kind === 'blade' ? effects.blade.hitRadius : kind === 'arrow' && skillShot ? 6 : 4;
  const shot: Projectile = { id: ++this.serial, x: from.x, y: from.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, radius, damage, kind, life: sprite === 'venom' ? 4 : 3.5, pierce, hit: new Set(), target, pierceScale, skillShot, field, sprite };
  if (kind === 'enemy' && 'kind' in from) shot.attacker = attackerOf(from as Enemy);
  s.projectiles.push(shot);
  return shot;
 }
 private castSkill(id: Exclude<SkillId, 'frost'>, rank: number, { level, finalRank, damage, radius }: ReturnType<typeof attackSkillStats>): boolean {
  const s = this.state, p = s.player, cfg = SKILLS[id];
  const rankIndex = rank - 1;
  if (id === 'shield') { p.shield = 1; this.effect('shieldRaise', p, SHIELD_FX_COLOR, cfg.radius, .55); return true; }
  if (id === 'meteor') {
   if (s.meteorShower || !s.enemies.some(enemy => enemy.hp > 0 && this.onScreen(enemy))) return false;
   s.meteorShower = { elapsed: 0, waves: 0, damage: damage / METEOR_SHOWER.waves };
   return true;
  }
  if (id === 'forkShot') {
   if (s.moonString) return false;
   let target: Enemy | undefined, longest = -1;
   for (const e of s.enemies) {
    if (e.hp <= 0 || !this.onScreen(e)) continue;
    const d = distance(p,e);
    if (d <= radius && d > longest) { target = e; longest = d; }
   }
   if (!target) return false;
   s.moonString = { anchor:{x:target.x,y:target.y}, elapsed:0, damage, soundAt:.16, nextHit:new Map() };
   this.hitMoonString();
   return true;
  }
  if (id === 'duskSeal') {
   if (this.relay) return false;
   const marked = this.rankedTarget(p,radius,true);
   if (!marked) return false;
   this.strikeSeal(marked,damage,rank,1);
   return true;
  }
  if (id === 'twinCut') {
   const marked = this.nearest(p, radius, new Set<number>(), true);
   if (!marked) return false;
   this.effect(id, marked, 0x86edaa, 21, .36, Math.atan2(marked.y - p.y, marked.x - p.x));
   this.damageEnemy(marked, damage, 0, undefined, id);
   this.damageEnemy(marked, damage, 4, undefined, id);
   return true;
  }
  if (id === 'fire') {
   const marked = this.rankedTarget(p,radius,false,true);
   if (!marked) return false;
   marked.brand = {elapsed:0, ticks:0, damage};
   return true;
  }
  const target = this.nearest(p, 500);
  if (!target) return false;
  if (id === 'lunge') {
   const close = this.priorityTarget(p, radius);
   if (!close) return false;
   const aim = unit(p, close), width = effects.lunge.width + (level - 1) * effects.lunge.widthStep;
   const direction = aim.x || aim.y ? aim : { x: Math.cos(p.facing), y: Math.sin(p.facing) };
   const end = { x: p.x + direction.x * radius, y: p.y + direction.y * radius };
   for (const enemy of s.enemies) {
    const along = clamp((enemy.x - p.x) * direction.x + (enemy.y - p.y) * direction.y, 0, radius);
    if (Math.hypot(enemy.x - p.x - direction.x * along, enemy.y - p.y - direction.y * along) < width + enemy.radius) this.damageEnemy(enemy, damage, 4, undefined, id);
   }
   this.effect('lance', p, 0xffbf53, width, .43, 0, undefined, end);
  } else if (id === 'quake') {
   if (!this.nearest(p, radius, new Set<number>(), true)) return false;
   this.aoe(p, radius, damage, 'quake', 0xe59042);
  } else if (id === 'sunder' || id === 'deadeye') {
   const marked = this.priorityTarget(p, radius, id === 'deadeye'
    ? candidate => isBoss(candidate.kind) ? 2 : Number(candidate.elite)
    : undefined);
   if (!marked) return false;
   if (id === 'deadeye') return !!this.shoot(p, marked, 'arrow', damage, DEADEYE_ARROW_SPEED, 1, 0, marked.id, 1, 'deadeye');
   this.effect(id, marked, 0xaf4c21, 31, .55);
   this.damageEnemy(marked, damage, 4, undefined, id);
  } else if (id === 'ricochet') {
   const marked = this.nearest(p, radius);
   if (!marked) return false;
   const speed = HEROES.archer.projectileSpeed;
   const count = cfg.count + level - 1 + Number(finalRank);
   const shot = this.shoot(p, marked, 'arrow', damage, speed, count, 0, undefined, 1, 'ricochet');
   if (!shot) return false;
   shot.life = radius / speed;
  } else if (id === 'prism') {
   const hit = new Set<number>();
   for (let i = 0; i < cfg.count + level - 1; i++) {
    const marked = this.nearest(p, radius, hit);
    if (!marked) return hit.size > 0;
    hit.add(marked.id);
    this.effect('prism', p, 0x6651fa, 12, .4, i, undefined, marked);
    this.damageEnemy(marked, damage, 4, undefined, id);
   }
  } else if (id === 'blastArrow') {
   const marked = this.nearest(p, BLAST_ARROW_AIM_RANGE);
   return !!marked && !!this.shoot(p, marked, 'arrow', damage, effects.blastArrow.speed, 1, 0, undefined, 1, 'blast', {
    kind: 'burn', radius, duration: effects.blastArrow.duration[rankIndex],
   });
  } else if (id === 'gravity') {
   return this.castGravityWell(GRAVITY_WELL.radius[rankIndex], damage);
  } else if (id === 'runeCross') {
   const width = effects.runeCross.width + (level - 1) * effects.runeCross.widthStep;
   for (const enemy of s.enemies) {
    const dx = Math.abs(enemy.x - target.x), dy = Math.abs(enemy.y - target.y);
    if (Math.max(dx, dy) <= radius + enemy.radius && Math.min(dx, dy) <= width + enemy.radius) this.damageEnemy(enemy, damage, 4, undefined, id);
   }
   this.effect('runeCross', target, 0xa34bc9, radius, .53, 0, undefined, undefined, width);
  } else if (id === 'whirl' || id === 'bash') {
   const close = this.nearest(p, radius, new Set<number>(), true);
   if (!close) return false;
   const angle = Math.atan2(close.y - p.y, close.x - p.x);
   const halfAngle = (effects[id].halfAngle + (level - 1) * effects[id].angleStep) * Math.PI / 180;
   if (id === 'whirl') {
    if (this.combo) return false;
    this.combo = { angle, halfAngle, radius, damage, next:this.combatTime+effects.whirl.interval, cut:2 };
    this.slash(p, radius, angle, halfAngle, damage * .3, 0xffba55, 0, id, 1);
   } else {
    this.slash(p, radius, angle, halfAngle, damage, 0xffb35a, effects.bash.knockback + (level - 1) * effects.bash.knockbackStep, id);
   }
  } else if (id === 'blade' || id === 'multishot') {
   const count = id === 'multishot' ? cfg.count + (level - 1) * effects.multishot.countStep : id === 'blade' ? level : 1;
   const style = id === 'multishot' ? 'volley' : id;
   const pierce = id === 'multishot' ? 1 : effects.blade.pierceBase + level - 1;
   for (let i = 0; i < count; i++) this.shoot(p, target, id === 'blade' ? 'blade' : 'arrow', damage, effects[id].speed, pierce, (i - (count - 1) / 2) * effects[id].spread, undefined, id === 'blade' ? effects.blade.pierceScale : 1, style);
  } else if (id === 'rain') {
   const { interval, waves } = effects.rain;
   this.addHazard(this.rainCenter(target, radius), radius, interval, damage / waves, 'player', 'rain', 'rainImpact', waves);
  } else if (id === 'chain') {
   const marked = this.nearest(p, cfg.radius + 1e-9);
   if (!marked) return false;
   this.effect('lightning', { x: marked.x + 25, y: marked.y - 145 }, 0x80dfff, 0, .34, 0, undefined, marked);
   this.damageEnemy(marked, damage, 4, undefined, id);
  }
  return true;
 }
 private rankedTarget(origin: Vec, radius: number, lowest = false, unmarked = false) {
  let best: Enemy | undefined;
  for (const e of this.state.enemies) {
   if (e.hp <= 0 || (unmarked && e.brand) || distance(origin,e) > radius) continue;
   if (!best || (lowest ? e.hp < best.hp : e.hp > best.hp)) best = e;
  }
  return best;
 }
 private strikeSeal(target: Enemy, damage: number, rank: number, count: number) {
  const ef = effects.duskSeal;
  this.effect('duskSeal',target,0xc67bff,21,.32);
  this.damageEnemy(target, damage, 0, undefined, 'duskSeal');
  if (this.hasWon() || target.hp > 0) return;
  // Only a killing blow can relay, so previous targets are already ineligible.
  const next = count < ef.targets[rank-1] && this.rankedTarget(target,ef.bounceRange,true);
  if (next) {
   this.relay = {target:next.id,rank,count:count+1,
    damage:damage*ef.retention[rank-1],next:this.combatTime+ef.interval};
   this.effect('soul',target,0xe0b5ff,8,ef.interval,0,undefined,next);
  } else {
   this.effect('sealEnd',target,0xe0b5ff,34,.42);
   this.onSound?.('sealEnd');
  }
 }
 private hitMoonString() {
  const { moonString:line, player:p, enemies } = this.state;
  if (!line) return;
  const { interval, halfWidth } = effects.forkShot;
  const dx = line.anchor.x - p.x, dy = line.anchor.y - p.y;
  const lengthSquared = dx*dx + dy*dy || 1;
  let hit = false;
  for (const e of enemies) {
   if (e.hp <= 0 || (line.nextHit.get(e.id) ?? 0) > line.elapsed + 1e-9) continue;
   const t = clamp(((e.x-p.x)*dx + (e.y-p.y)*dy) / lengthSquared,0,1);
   const x = p.x+t*dx, y = p.y+t*dy;
   if ((x-e.x)**2 + (y-e.y)**2 > (halfWidth + e.radius)**2) continue;
   line.nextHit.set(e.id,line.elapsed + interval);
   this.effect('shotImpact', {x,y}, 0x89faff, 14, .24, Math.atan2(dy,dx));
   this.damageEnemy(e, line.damage, 0, 'tick', 'forkShot');
   hit = true;
   if (this.hasWon()) return;
  }
  if (hit && line.elapsed >= line.soundAt) {
   this.onSound?.('moonPluck');
   line.soundAt = line.elapsed + .16;
  }
 }
 private advanceDelayedSkills(dt: number) {
  const s = this.state;
  const string = s.moonString;
  if (string) {
   string.elapsed += dt;
   const {ticks,interval} = effects.forkShot;
   if (string.elapsed + 1e-9 >= ticks*interval) delete s.moonString;
   else this.hitMoonString();
   if (this.hasWon()) return;
  }
  const relay = this.relay;
  if (relay && this.combatTime+1e-9 >= relay.next) {
   this.relay = undefined;
   const next = s.enemies.find(e=>e.id===relay.target && e.hp>0);
   if (next) {
    this.effect('sealEnd',next,0xc58afa,12,.2);
    this.onSound?.('sealJump',relay.count-1);
    this.strikeSeal(next,relay.damage,relay.rank,relay.count);
    if (this.hasWon()) return;
   }
  }
  if (!s.skills.fire) return;
  const {interval,ticks,burnShare} = effects.fire;
  for (const enemy of s.enemies) {
   const mark = enemy.brand;
   if (!mark || enemy.hp <= 0) continue;
   mark.elapsed += dt;
   while (mark.ticks < ticks && mark.elapsed+1e-9 >= interval*(mark.ticks+1)) {
    mark.ticks++;
    this.damageEnemy(enemy,mark.damage*burnShare/ticks,0,'tick','fire');
    if (enemy.hp <= 0 || this.hasWon()) break;
   }
   if (this.hasWon()) return;
   if (mark.ticks >= ticks || enemy.hp <= 0) {
    delete enemy.brand;
    if (enemy.hp <= 0) continue;
    this.effect('fire',enemy,0xff6b36,36,.44);
    this.onSound?.('brandBurst');
    this.damageEnemy(enemy,mark.damage*(1-burnShare),0,{angle:0,heavy:true},'fire');
    if (this.hasWon()) return;
   }
  }
 }
 private castGravityWell(radius: number, damage: number) {
  const { player, enemies } = this.state;
  const { minRange, maxRange, pullDuration } = GRAVITY_WELL;
  let anchor: Enemy | undefined, bestDistance = 0;
  for (const enemy of enemies) {
   if (enemy.hp <= 0 || enemy.kind === 'warden' || enemy.rootPillar) continue;
   const range = distance(player, enemy);
   if (range < minRange || range > maxRange || range <= bestDistance) continue;
   anchor = enemy; bestDistance = range;
  }
  if (!anchor) return false;
  const center = { x: anchor.x, y: anchor.y };
  for (const enemy of enemies) {
   if (enemy.hp <= 0 || distance(center, enemy) >= radius + enemy.radius) continue;
   this.damageEnemy(enemy, damage, 0, undefined, 'gravity');
   if (enemy.hp <= 0 || enemy.kind === 'warden' || enemy.rootPillar) continue;
   delete enemy.entryTarget;
   delete enemy.assault;
   delete enemy.regionalMove;
   if (enemy.bossCast) {
    delete enemy.bossCast;
    enemy.phase = 'recover';
    enemy.timer = .6;
   }
   enemy.gravityPull = { from: { x: enemy.x, y: enemy.y }, to: center, elapsed: 0 };
  }
  this.effect('gravity', center, 0x6a41b9, radius, pullDuration + .22);
  return true;
 }
 private rainCenter(fallback: Enemy, radius: number): Vec {
  const { act, player, enemies } = this.state;
  const live = enemies.filter(e => e.hp > 0);
  // The forest keeps its original 80px density check and spawn-order tie break.
  const candidates = act === 1 ? live.slice(0, 35) : live;
  const ranges = live.map(e => act === 1 ? 80 : radius + e.radius);
  const weights = live.map(e => act > 1 && distance(player, e) < 140 ? 3 : 1);
  let best = fallback, bestScore = 0, nearest = Infinity;
  for (const center of candidates) {
   let score = 0;
   for (let i = 0; i < live.length; i++) {
    if (distance(center, live[i]) < ranges[i]) score += weights[i];
   }
   const gap = act === 1 ? 0 : distance(player, center);
   if (score > bestScore || (score === bestScore && gap < nearest)) {
    best = center;
    bestScore = score;
    nearest = gap;
   }
  }
  return { x: best.x, y: best.y };
 }
 private aoe(center: Vec, radius: number, damage: number, effect: 'quake' | 'blast' | 'ring', color: number) {
  const s = this.state;
  this.effect(effect, center, color, radius, effect === 'quake' ? .64 : .45);
  for (const e of s.enemies) {
   if (e.hp <= 0 || distance(center, e) >= radius + e.radius) continue;
   this.damageEnemy(e, damage, 4, undefined, effect === 'blast' ? 'blastArrow' : effect === 'ring' ? 'rain' : 'quake');
   if (effect === 'quake' && e.hp > 0 && !isBoss(e.kind)) {
    e.stunnedUntil = s.elapsed + effects.quake.stun;
    e.slowedUntil = e.stunnedUntil + effects.quake.duration;
    if (e.regionalMove) { delete e.regionalMove; e.timer = 1; }
   }
  }
 }
 private splitOrb(shot: Projectile, impact: Enemy) {
  const speed = HEROES.mage.projectileSpeed * .85;
  const used = new Set([impact.id]);
  for (const angle of [-1.55, Math.PI, 1.55]) {
   const target = this.nearest(impact, weaponRules.mage.retargetRange, used) ?? impact;
   used.add(target.id);
   const shard = this.shoot(impact, { x: impact.x + shot.vx, y: impact.y + shot.vy }, 'magic',
    shot.damage / 3, speed, 1, angle, target.id);
   if (shard) Object.assign(shard, { evolution: 'shard', scatterTime: .17, radius: 4, life: 2 });
  }
 }
 private wardTravelTime(shot: Projectile, dt: number, rank: number) {
  const {player} = this.state;
  const x = shot.x - player.x, y = shot.y - player.y;
  const speedSquared = shot.vx ** 2 + shot.vy ** 2;
  if (speedSquared === 0) return dt;
  const radius = WIND_WARD.radius[rank - 1];
  const dot = x * shot.vx + y * shot.vy;
  const discriminant = dot ** 2 - speedSquared * (x ** 2 + y ** 2 - radius ** 2);
  if (discriminant <= 0) return dt;
  const root = Math.sqrt(discriminant);
  const entry = Math.max(0, (-dot - root) / speedSquared);
  const exit = (-dot + root) / speedSquared;
  if (entry >= dt || exit <= entry) return dt;
  const speedScale = 1 - WIND_WARD.slow[rank - 1];
  if (speedScale === 0) return entry;
  const timeInside = Math.min(dt - entry, (exit - entry) / speedScale);
  return dt - timeInside * (1 - speedScale);
 }
 private moveProjectiles(dt: number, frozen: boolean) {
  const s = this.state;
  for (const shot of s.projectiles) {
   if (s.player.hp <= 0 || s.status === 'victory') break;
   if (frozen && shot.kind === 'enemy') continue;
   if (shot.skillShot === 'ricochet') {
    this.moveRicochet(shot, dt);
    continue;
   }
   const wardRank = s.skills.windWard ?? 0;
   const travelTime = shot.kind === 'enemy' && wardRank ? this.wardTravelTime(shot, dt, wardRank) : dt;
   shot.life -= travelTime;
   if (shot.life <= 0) continue;
   if (shot.scatterTime && shot.scatterTime > 0) {
    shot.scatterTime -= dt;
    shot.x = clamp(shot.x + shot.vx * dt, -45, W.width + 45);
    shot.y = clamp(shot.y + shot.vy * dt, -55, W.height + 55);
    continue;
   }
   if (shot.target) {
    const marked = s.enemies.find(e => e.id === shot.target && e.hp > 0 && !shot.hit.has(e.id));
    const targetedArrow = shot.skillShot === 'deadeye';
    if (targetedArrow && !marked) { shot.life = 0; continue; }
    const enemy = marked ?? this.nearest(shot, weaponRules.mage.retargetRange, shot.hit);
    if (enemy) {
     shot.target = enemy.id; const d = unit(shot, enemy), speed = Math.hypot(shot.vx, shot.vy);
     const turn = shot.evolution === 'shard' || targetedArrow ? 1 : Math.min(1, dt * weaponRules.mage.turnRate);
     const vx = shot.vx + (d.x * speed - shot.vx) * turn, vy = shot.vy + (d.y * speed - shot.vy) * turn, length = Math.hypot(vx, vy) || 1;
     shot.vx = vx / length * speed; shot.vy = vy / length * speed;
    }
   }
   const startX = shot.x, startY = shot.y, dx = shot.vx * travelTime, dy = shot.vy * travelTime;
   shot.x += dx; shot.y += dy;
   if (shot.kind === 'enemy') {
    if (distance(shot, s.player) < shot.radius + W.playerRadius) {
     this.damagePlayer(shot.damage, 'projectile', { x: shot.x - shot.vx * .12, y: shot.y - shot.vy * .12 }, true, shot.attacker);
     shot.life = 0;
    }
    continue;
   }
   const length = Math.hypot(dx, dy), ux = dx / (length || 1), uy = dy / (length || 1);
   const impacts: { enemy: Enemy; entry: number }[] = [];
   const markedOnly = shot.evolution === 'shard' || shot.skillShot === 'deadeye';
   for (const e of s.enemies) {
    if (e.hp <= 0 || shot.hit.has(e.id) || (markedOnly && e.id !== shot.target)) continue;
    const x = e.x - startX, y = e.y - startY;
    const radius = shot.radius + e.radius;
    if (Math.abs(x) >= radius + Math.abs(dx) || Math.abs(y) >= radius + Math.abs(dy)) continue;
    if (!length) {
     if (x * x + y * y < radius * radius) impacts.push({ enemy: e, entry: 0 });
     continue;
    }
    const along = x * ux + y * uy, across = x * uy - y * ux;
    if (Math.abs(across) >= radius) continue;
    const halfChord = Math.sqrt(radius * radius - across * across);
    const entry = along - halfChord;
    if (entry >= length || along + halfChord <= 0) continue;
    impacts.push({ enemy: e, entry: Math.max(0, entry) });
   }
   // The edge of a larger hitbox can be reached before a closer enemy's center.
   impacts.sort((a, b) => a.entry - b.entry || a.enemy.id - b.enemy.id);
   for (const { enemy: e } of impacts) {
    if (shot.field) {
     this.landFieldShot(shot.damage, e, shot.field);
     shot.life = 0;
     break;
    }
    const angle = Math.atan2(shot.vy, shot.vx);
    if (!shot.skillShot && shot.kind !== 'blade') {
     const style = shot.kind === 'magic' ? 'magic' : shot.hit.size > 0 ? 'pierce' : 'arrow';
     const edge = e.radius * .55;
     const at = { x: e.x - Math.cos(angle) * edge, y: e.y - Math.sin(angle) * edge };
     this.onFeedback?.({ kind: 'strike', style, at, angle, secondary: shot.hit.size > 0 });
    }
    shot.hit.add(e.id);
    if (shot.skillShot === 'deadeye') this.effect('deadeye', e, 0xffdf75, 12, .24, angle);
    if (shot.chill) {
     e.chilledUntil = s.elapsed + shot.chill.duration;
     if (shot.hit.size === 1) this.onSound?.('pierce');
    }
    this.damageEnemy(e, shot.damage + (shot.chill?.damage ?? 0), shot.evolution === 'blade' ? weaponRules.warrior.knockback : 4,
     { angle, heavy:shot.critical, critical:shot.critical },
     shot.skillShot === 'volley' ? 'multishot' : shot.skillShot === 'blast' ? 'blastArrow' : shot.skillShot ?? 'weapon',
     shot.chill ? shot.damage : undefined);
    if (this.hasWon()) break;
    if (shot.evolution === 'orb') this.splitOrb(shot, e);
    if (shot.kind === 'magic' || shot.evolution) {
     const color = shot.evolution === 'arrow' ? 0xbbff8f : shot.evolution === 'blade' ? 0x68f5e3 : shot.evolution ? 0xff83ca : 0xad8dff;
     this.effect(shot.evolution === 'orb' ? 'orbSplit' : 'shotImpact', shot.evolution ? e : shot, color, shot.evolution === 'shard' ? 11 : 20, .24, angle);
    }
    shot.damage *= shot.pierceScale ?? 1;
    shot.pierce--;
    if (shot.pierce <= 0) { shot.life = 0; break; }
   }
  }
  s.projectiles = s.projectiles.filter(p => p.life > 0 && p.x > -50 && p.x < W.width + 50 && p.y > -60 && p.y < W.height + 60);
 }
 private moveRicochet(shot: Projectile, dt: number) {
  const speed = Math.hypot(shot.vx, shot.vy);
  const dx = shot.vx / speed, dy = shot.vy / speed;
  let travel = speed * Math.min(shot.life, dt);
  let first: Enemy | undefined;
  for (const enemy of this.state.enemies) {
   if (enemy.hp <= 0) continue;
   const x = enemy.x - shot.x, y = enemy.y - shot.y, radius = shot.radius + enemy.radius;
   const along = x * dx + y * dy, across = x * dy - y * dx;
   if (Math.abs(across) >= radius || along < -radius || along > travel + radius) continue;
   const halfChord = Math.sqrt(radius * radius - across * across);
   const entry = Math.max(0, along - halfChord);
   if (along + halfChord < 0 || entry > travel) continue;
   travel = entry;
   first = enemy;
  }
  shot.x += dx * travel; shot.y += dy * travel; shot.life -= dt;
  if (!first) return;
  shot.life = 0;
  this.onSound?.('ricochetImpact');
  this.effect('ricochetImpact', shot, 0x67d9ff, 16, .32);
  let source: Vec = shot;
  let previous = { x: first.x, y: first.y };
  shot.hit.add(first.id);
  this.damageEnemy(first, shot.damage, 4, undefined, 'ricochet');
  for (let i = 1; i < shot.pierce && !this.hasWon(); i++) {
   const next = this.nearest(previous, effects.ricochet.bounceRange, shot.hit);
   if (!next) break;
   shot.hit.add(next.id);
   previous = { x: next.x, y: next.y };
   this.effect('ricochet', source, 0x67d9ff, 12, .42 + i * .025, i, undefined, previous);
   this.damageEnemy(next, shot.damage * effects.ricochet.damageRetention ** i, 4, undefined, 'ricochet');
   source = previous;
  }
 }
 private landFieldShot(damage: number, enemy: Enemy, { radius, duration }: FieldShot) {
  const impact = { x: enemy.x, y: enemy.y };
  const parts = blastParts(damage, duration, effects.blastArrow);
  this.state.groundFields.push({ x: impact.x, groundY: impact.y - this.state.scroll,
   radius, remaining: duration, kind: 'burn', damage: parts.tick });
  this.onSound?.('blastImpact');
  this.aoe(impact, radius, parts.impact, 'blast', 0xcf5828);
 }
 private inGroundField(field: GroundField, enemy: Enemy) {
  return Math.hypot(enemy.x - field.x, enemy.y - field.groundY - this.state.scroll) < field.radius + enemy.radius;
 }
 private onScreen({ x, y, radius }: Vec & { radius:number }) {
  return x + radius > 0 && x - radius < W.width && y + radius > 0 && y - radius < W.height;
 }
 private updateMeteorShower(dt: number) {
  const s = this.state, shower = s.meteorShower;
  if (!shower) return;
  const { interval, waves, afterglow } = METEOR_SHOWER;
  shower.elapsed += dt;
  if (shower.waves < waves && shower.elapsed >= (shower.waves + 1) * interval - 1e-9) {
   shower.waves++;
   this.onSound?.('meteorImpact');
   for (const enemy of s.enemies) {
    if (enemy.hp > 0 && this.onScreen(enemy)) this.damageEnemy(enemy, shower.damage, 0, { angle: Math.PI / 3, heavy: shower.waves === 1 }, 'meteor');
    if (this.hasWon()) return;
   }
  }
  if (shower.elapsed >= waves * interval + afterglow) s.meteorShower = undefined;
 }
 private updateGroundFields(dt: number) {
  const s = this.state;
  if (!s.groundFields.length) return;
  const burning = s.groundFields.filter(field => field.kind === 'burn');
  if (burning.length) {
   for (const enemy of s.enemies) {
    if (enemy.hp <= 0) continue;
    let damage = 0, covered = 0;
    for (const field of burning) {
     if (!this.inGroundField(field, enemy)) continue;
     damage = Math.max(damage, field.damage);
     covered = Math.max(covered, field.remaining);
    }
    if (!covered) { this.burnExposure.delete(enemy); continue; }
    let exposure = (this.burnExposure.get(enemy) ?? 0) + Math.min(dt, covered);
    if (exposure >= ARCHER_FIELDS.burnInterval - 1e-9) {
     this.damageEnemy(enemy, damage, 0, 'tick', 'blastArrow');
     exposure = Math.max(0, exposure - ARCHER_FIELDS.burnInterval);
    }
    this.burnExposure.set(enemy, exposure);
    if (this.hasWon()) return;
   }
  }
  for (const field of s.groundFields) field.remaining -= dt;
  if (burning.length && burning.every(field => field.remaining <= 1e-9)) this.burnExposure = new WeakMap();
  s.groundFields = s.groundFields.filter(field => field.remaining > 1e-9);
 }
 private addHazard(center: Vec, radius: number, delay: number, damage: number, caster: Enemy | 'player', kind: Hazard['kind'], impactSound?: CombatSound, waves = 1, formation?: Hazard['formation']) {
  const owner = caster === 'player' ? 'player' : 'enemy';
  const attacker = caster === 'player' ? undefined : attackerOf(caster);
  if (this.state.hazards.length < W.maxHazards) this.state.hazards.push({ id: ++this.serial, x: center.x, y: center.y, radius, delay, life: delay * waves + (kind === 'poison' ? 2.4 : .45), damage, owner, attacker, kind, fired: false, windup: delay, impactSound, ...(formation ? { formation } : {}), ...(waves > 1 ? { wavesLeft: waves } : {}) });
 }
 private updateHazards(dt: number, frozen: boolean) {
  for (const h of this.state.hazards) {
   if (this.state.player.hp <= 0) break;
   if (frozen && h.owner === 'enemy') continue;
   h.delay -= dt; h.life -= dt;
   if (h.kind === 'poison') {
    if (h.delay > 0 || h.life <= 0) continue;
    if (!h.fired && h.impactSound) this.onSound?.(h.impactSound);
    h.fired = true;
    if (!h.hitPlayer && this.state.player.invincible <= 0 && distance(h,this.state.player) < h.radius) {
     h.hitPlayer = true;
     this.damagePlayer(h.damage, 'ground', h, false, h.attacker);
    }
    continue;
   }
   if (h.kind === 'vines') {
    if (h.delay > 0 || h.life <= 0) continue;
    if (!h.fired) this.onSound?.('briarImpact');
    h.fired = true;
    const p = this.state.player;
    const dx = Math.abs(p.x - h.x), dy = Math.abs(p.y - h.y);
    if (!h.hitPlayer && p.invincible <= 0 && (h.horizontal ? dy : dx) < FLOWER_VINES.halfWidth && (h.horizontal ? dx : dy) < FLOWER_VINES.halfHeight) {
     h.hitPlayer = true;
     this.damagePlayer(h.damage, 'ground', h);
    }
    continue;
   }
   while (h.delay <= 1e-9 && !h.fired) {
    if (h.wavesLeft && h.wavesLeft > 1) {
     h.wavesLeft--;
     h.delay += h.windup ?? 0;
    } else h.fired = true;
    if (h.impactSound) this.onSound?.(h.impactSound);
    if (h.owner === 'player') {
     this.aoe(h, h.radius, h.damage, 'ring', 0xdcecc3);
     if (this.hasWon()) return;
    }
    else {
     this.effect('ring', h, 0xee936d, h.radius, .4);
     if (distance(h, this.state.player) < h.radius) this.damagePlayer(h.damage, h.impactSound === 'grormSlam' ? 'slam' : 'ground', h, false, h.attacker);
    }
   }
  }
  this.state.hazards = this.state.hazards.filter(h => h.life > 0);
 }
 damageEnemy(enemy: Enemy, amount: number, knockback = 4, impact?: { angle: number; heavy?: boolean; critical?: boolean; maxHpRatio?: number } | 'tick', source: AttackId = 'weapon', weaponPart?: number) {
  if (enemy.hp <= 0 || this.state.status === 'victory' || this.state.status === 'gameover' || this.state.status === 'crossroad') return;
  const multiplier = (isBoss(enemy.kind) || enemy.elite) && this.state.relicStats.bossDamageBonus > 0 ? 1 + this.state.relicStats.bossDamageBonus : 1;
  amount *= multiplier;
  // Apply the shield's per-target ceiling after all offensive bonuses.
  if (impact && impact !== 'tick' && impact.maxHpRatio !== undefined) amount = Math.min(amount, enemy.maxHp * impact.maxHpRatio);
  const before = enemy.hp;
  enemy.hp -= amount;
  // Keep a single impact. Attribute just the HP removed, with the arrow applied before its cold bonus.
  const dealt = before - Math.max(0, enemy.hp);
  if (source === 'weapon' && this.state.hero === 'warrior' && this.state.act === 1 &&
      enemy.kind === 'boss' && !enemy.bossStyle && dealt > 0) {
   enemy.contactGuardUntil = this.combatTime + weaponRules.warrior.wolfContactGuard;
  }
  if (weaponPart !== undefined) {
   const arrow = Math.min(dealt, weaponPart * multiplier);
   recordAttack(this.report, 'weapon', arrow, arrow >= before);
   recordAttack(this.report, 'pierce', dealt - arrow, arrow < before && enemy.hp <= 0);
  } else recordAttack(this.report, source, dealt, enemy.hp <= 0);
  enemy.hitFlash = impact === 'tick' ? .055 : .12;
  if (impact !== 'tick' && this.onFeedback) {
   const { player } = this.state;
   const angle = impact?.angle ?? Math.atan2(enemy.y - player.y, enemy.x - player.x);
   this.onFeedback({ kind: 'enemyHit', enemy, angle, heavy: impact?.heavy ?? false });
  }
  this.effect('hit', enemy, 0xffedc2, impact === 'tick' ? 5 : 9, .14);
  const critical = impact !== 'tick' && impact?.critical;
  this.effect('text', { x: enemy.x + this.random() * 12 - 6, y: enemy.y - 15 }, critical ? 0xffcc29 : 0xffecc9, 0, .65, 0, `${Math.round(amount)}${critical ? '!' : ''}`);
  if (knockback && !enemy.rootPillar && !isBoss(enemy.kind) && this.state.timeStopRemaining <= 0) { const away = unit(this.state.player, enemy); enemy.x += away.x * knockback; enemy.y += away.y * knockback; }
  if (enemy.hp > 0) return;
  const s = this.state; s.kills++; if (isBoss(enemy.kind)) {
   s.bosses++;
   if (enemy.kind !== 'warden') this.onMiddleBossDefeat?.();
  }
  if (s.act === 1 && s.elapsed < 120 && !s.enemies.some(other => other.hp > 0)) {
   this.spawnTimer = Math.min(this.spawnTimer, .35);
  }
  const killGold = enemy.kind === 'warden' ? B.bossGold : isBoss(enemy.kind) ? 0 : B.goldPerKill * (enemy.elite ? 3 : 1);
  this.goldRaw += killGold * (1 + this.save.upgrades.gold * PERMANENT.gold.step + s.relicStats.goldBonus);
  s.gold = Math.floor(this.goldRaw);
  const deathDuration = enemyDefeatDuration(enemy);
  if (isBoss(enemy.kind)) {
   const minute = bossDefeatMinute(enemy);
   const { color, radius } = bossDefeats[minute];
   this.effect('boss-death', enemy, color, radius, deathDuration).bossMinute = minute;
  } else this.effect('death', enemy, 0xadd48a, enemy.radius, deathDuration);
  this.onFeedback?.({ kind: 'enemyDefeat', enemy });
  if (enemy.kind === 'warden') {
   this.goldRaw += CAMPAIGN.clearGold * (1 + s.rank * .5) * (s.act === 3 ? 1.5 : s.act === 2 ? 1.25 : 1);
   s.gold = Math.floor(this.goldRaw);
   delete s.moonString; this.relay = undefined;
   s.timeStopRemaining = 0; s.choices = []; s.projectiles = []; s.hazards = []; s.groundFields = []; s.meteorShower = undefined; this.pendingChoices = 0; this.pendingKillXp = [];
   if (!s.singleAct && s.act < 3) {
    s.withdrawn += s.enemies.filter(other => other !== enemy && other.hp > 0).length;
    s.enemies = [];
    s.pickups = [];
    s.status = 'crossroad';
    s.crossroadLock = CROSSROAD_TIME;
    s.crossroadChoice = undefined;
    s.crossroadProgress = 0;
   } else {
    s.status = 'victory';
   }
   this.onSound?.('victory');
   return;
  }
  if (enemy.kind === 'boss') this.onSound?.('grormDefeat');
  if (enemy.kind === 'briar') this.onSound?.('briarDefeat');
  const actWave = s.act > 1 ? actMiddleBossSchedule(s.actNode).find(w => w.at === enemy.middleWave) : undefined;
  const wave = isBoss(enemy.kind) && s.act === 1 ? MIDDLE_BOSS_WAVES.find(w => w.at === enemy.middleWave) : undefined;
  const reward = wave?.enemies.find(member => member.kind === enemy.kind);
  const actReward = actWave?.enemies.find(member => member.kind === enemy.kind && (!enemy.bossTitle || member.title === enemy.bossTitle)) ?? actWave?.enemies[0];
  this.dropPickup(enemy, actReward?.gold ?? reward?.gold);
  let xp = ENEMIES[enemy.kind].xp;
  if (actWave && actReward) {
   xp = Math.max(xp, s.xpNext * 1.15);
  } else if (wave && reward) {
   // Use one level threshold for the whole wave, however long it takes to finish.
   const firstKill = !this.middleWaveXpBase.has(wave.at);
   const base = this.middleWaveXpBase.get(wave.at) ?? s.xpNext;
   this.middleWaveXpBase.set(wave.at, base);
   xp = Math.max(xp, base * (reward.xpBars + (firstKill ? wave.firstKillBonus : 0)));
  } else if (!isBoss(enemy.kind)) {
   xp *= (s.act === 1 ? regularXpScale(s.elapsed) : actEnemyScale(s.act, s.actElapsed, s.actNode).xp) * (enemy.elite ? 2 : 1);
  }
  this.pendingKillXp.push({ at: this.combatTime + deathDuration, xp: Math.round(xp) });
 }
 private awardKillXp() {
  if (!this.pendingKillXp.length || this.state.status !== 'running') return;
  let total = 0;
  this.pendingKillXp = this.pendingKillXp.filter(reward => {
   if (reward.at > this.combatTime + 1e-9) return true;
   total += reward.xp;
   return false;
  });
  if (total) this.gainXp(total);
 }

 private dropPickup(enemy: Enemy, chestGold = PICKUPS.firstChestGold) {
  const s = this.state;
  let kind: Pickup['kind'], gold = 0;
  if (isBoss(enemy.kind)) {
   kind = 'chest';
   gold = chestGold;
  } else {
   const actTime = s.act === 1 ? s.elapsed : s.actElapsed;
   if (actTime < PICKUPS.from || s.finalSpawned) return;
   const roll = enemy.seed / (Math.PI * 2);
   if (roll < PICKUPS.healChance && this.healDrops < PICKUPS.maxHeals[s.act - 1]) {
    kind = 'heal';
    this.healDrops++;
   } else if (roll >= PICKUPS.healChance && roll < PICKUPS.healChance + PICKUPS.coinChance) {
    kind = 'coin';
    gold = PICKUPS.coinGold;
   } else return;
  }
  // Ground-space Y remains fixed while the camera scrolls down the field.
  const dropY = clamp(enemy.y, W.minY, W.height - W.margin);
  const toss = kind === 'chest' && dropY > PICKUPS.chestLandingY;
  const pickup: Pickup = { kind, gold,
   ...(toss ? { toss: {from:dropY, progress:0} } : {}),
   x: clamp(enemy.x, W.margin, W.width - W.margin), groundY: (toss ? PICKUPS.chestLandingY : dropY) - s.scroll };
  s.pickups.push(pickup);
  if (kind === 'chest') this.onFeedback?.({ kind: s.act === 1 && enemy.middleWave === MIDDLE_BOSS_WAVES[0].at ? 'firstChest' : 'chest', pickup });
 }
 private collectPickups(dt:number) {
  const s = this.state, p = s.player;
  const radius = PICKUPS.radius * (1 + s.relicStats.magnetBonus);
  s.pickups = s.pickups.filter(pickup => {
   if (pickup.toss) {
    pickup.toss.progress += dt / PICKUPS.chestFlight;
    pickup.groundY = PICKUPS.chestLandingY - s.scroll;
    if (pickup.toss.progress < 1 - 1e-9) return true;
    delete pickup.toss;
    this.effect('chestPickup', { x:pickup.x, y:PICKUPS.chestLandingY }, 0xffcf60, 38, .46);
    this.onSound?.('chestLand');
   }
   const y = pickup.groundY + s.scroll;
   if (y > W.height + radius) return false;
   if (Math.hypot(p.x - pickup.x, p.y - y) > radius) return true;
   if (pickup.kind === 'heal') {
    const heal = Math.min(p.maxHp - p.hp, p.maxHp * PICKUPS.healFraction);
    if (heal <= 0) return true;
    p.hp += heal;
    this.onSound?.('healPickup');
    this.effect('ring', p, 0x9ef7c6, 36, .35);
    this.effect('text', p, 0xcce8ad, 0, 1.3, 0, `체력 +${Math.ceil(heal)}`);
   } else {
    const before = s.gold;
    this.goldRaw += pickup.gold * (1 + this.save.upgrades.gold * PERMANENT.gold.step + s.relicStats.goldBonus);
    s.gold = Math.floor(this.goldRaw);
    const chest = pickup.kind === 'chest';
    const label = chest ? '중간보스 보물 · ' : '';
    if (chest) {
     this.onFeedback?.({ kind: 'chestCollected', pickup, amount: s.gold - before });
     this.effect('chestPickup', { x: pickup.x, y }, 0xffce63, 58, .8);
     this.onSound?.('chestPickup');
    } else {
     this.onSound?.('coinPickup');
     this.effect('ring', p, 0xffdf80, 26, .25);
    }
    this.effect('text', p, 0xffd38a, 0, 1.4, 0, `${label}+${s.gold - before}G`);
   }
   return false;
  });
 }
 damagePlayer(amount: number, cause?: DamageCause, source?: Vec, canEvade = false, attacker?: Attacker & Pick<Enemy, 'regionalMove'>) {
  const s = this.state, p = s.player; if (p.invincible > 0 || s.status !== 'running') return;
  p.invincible = W.invincibility;
  if (cause && s.relicStats.damageReduction > 0) amount *= Math.max(0.45, 1 - s.relicStats.damageReduction);
  if (p.shield > 0) {
   p.shield--;
   if (!p.shield && s.skills.shield) this.skillTimers.shield = SHIELD_RECHARGE[s.skills.shield - 1];
   this.effect('shieldBreak', p, SHIELD_FX_COLOR, 44, .55);
   this.onSound?.('shieldBlock');
   return;
  }
  const evasion = B.speedEvasion[s.passives.speed - 1] ?? 0;
  if (canEvade && evasion > 0 && this.random() < evasion) {
   this.effect('text', { x: p.x, y: p.y - 20 }, 0xff595e, 0, .65, 0, '회피');
   return;
  }
  const previousHp = p.hp;
  p.hp = Math.max(0, p.hp - amount); this.effect('hit', p, 0xf2937e, 27, .25);
  if (p.hp < previousHp) {
   // A regional rush uses contact collision and evasion, but appears as a charge in the recap.
   const reason = cause === 'contact' && attacker?.regionalMove?.kind === 'rush' ? 'charge' : cause ?? 'unknown';
   recordHurt(this.report, s.actNode, s.elapsed, reason, previousHp - p.hp, attacker);
  }
  if (cause && source && p.hp < previousHp) this.onFeedback?.({ kind: 'hurt', cause, source, amount: previousHp - p.hp });
  if (p.hp <= 0) { s.status = 'gameover'; this.onSound?.('defeat'); }
 }
 gainXp(amount: number) {
  this.applyXp(amount * (1 + this.state.relicStats.xpBonus));
 }
 protected applyXp(amount: number) {
  const s = this.state; s.xp += amount;
  while (s.xp >= s.xpNext) { s.xp -= s.xpNext; s.level++; s.xpNext = Math.round(s.xpNext * B.xpGrowth + B.xpIncrement); this.pendingChoices++; }
  if (this.pendingChoices > 0 && s.status === 'running') this.nextChoice();
 }
 private nextChoice() {
  const s = this.state; if (this.pendingChoices <= 0) { s.choices = []; s.status = 'running'; return; }
  s.choices = rollUpgrades(s, this.random); s.status = 'upgrade';
 }
 get canReroll() { return this.state.rerolls > 0 && this.hasRerollOptions; }
 get hasRerollOptions() {
  const s = this.state;
  return s.status === 'upgrade' && availableUpgrades(s).some(option => !s.choices.some(old => old.id === option.id));
 }
 rerollChoices(): boolean {
  if (!this.canReroll) return false;
  const s = this.state;
  s.choices = rollUpgrades(s, this.random, s.choices);
  s.rerolls--;
  return true;
 }
 chooseUpgrade(id: string): boolean {
  const s = this.state; if (s.status !== 'upgrade' || !s.choices.some(c => c.id === id)) return false;
  if (id === 'evolve') {
   s.evolved = true;
   this.effect('ring', s.player, 0xffe2a4, 130, 1);
   this.effect('evolve', s.player, parseInt(HEROES[s.hero].color.slice(1), 16), 96, .95);
   this.effect('text', { x: s.player.x, y: s.player.y - 34 }, 0xffefad, 0, 1.8, 0, `★ ${EVOLUTIONS[s.hero].name}`);
   this.onSound?.('evolve');
  }
  else if (id === 'weapon') s.weaponLevel++;
  else if (id === 'reserve:gold') { this.goldRaw += 8; s.gold = Math.floor(this.goldRaw); }
  else if (id === 'reserve:hp') s.player.maxHp += 4;
  else if (id === 'reserve:speed') s.player.speed += 3;
  else if (id.startsWith('skill:')) {
   const key = id.slice(6) as SkillId;
   if (!utilitySkills.has(key)) learnAttack(this.report, key);
   s.skills[key] = (s.skills[key] ?? 0) + 1;
   if (key === 'frost' || key === 'windWard') this.onSound?.(key);
   else {
    const remaining = this.skillTimers[key] ?? 0;
    this.skillTimers[key] = key === 'shield' ? Math.min(remaining, SHIELD_RECHARGE[s.skills[key] - 1]) : 0;
   }
  }
  else if (id.startsWith('blessing:')) {
   applyBlessing(s, id as BlessingId);
  }
  else {
   const key = id.slice(8) as PassiveId;
   s.passives[key]++;
   if (key === 'vitality') {
    const bonus = B.vitalityMaxHp[s.passives.vitality - 1];
    s.player.maxHp += bonus;
    s.player.hp += bonus;
    this.vitalityTime = 0;
   } else if (key === 'speed') s.player.speed += HEROES[s.hero].speed * B.speedStep;
  }
  this.pendingChoices--; this.nextChoice(); return true;
 }
 chooseCrossroad(choice: WorldNodeId | 'return'): boolean {
  const s = this.state;
  if (s.status !== 'crossroad') return false;
  if (choice === 'return') {
   s.crossroadChoice = 'return';
   s.crossroadProgress = 1;
   s.status = 'victory';
   return true;
  }
  const branches = branchNodesFor(s.actNode);
  const next = branches.find(node => node.id === choice);
  if (!next) return false;
  const schedule = actMiddleBossSchedule(next.id);
  this.combo = undefined;
  this.relay = undefined;
  delete s.moonString;
  s.act = next.act;
  this.healDrops = 0;
  s.actNode = next.id;
  s.actElapsed = 0;
  s.actDuration = next.duration;
  s.route = [...s.route, next.id];
  s.finalBossName = next.bossName;
  s.finalSpawned = false;
  s.nextBoss = schedule[0]?.at ?? Infinity;
  s.enemies = [];
  s.projectiles = [];
  s.hazards = [];
  s.groundFields = [];
  s.pickups = [];
  s.meteorShower = undefined;
  this.pendingKillXp = [];
  this.middleWaveXpBase.clear();
  this.spawnTimer = 1.2;
  this.nextShamanAt = 0;
  this.assaultQueue = []; this.pillarsRaised = false;
  this.nextRegionalMoveAt = 0;
  this.nextScorpionAt = 0;
  this.nextEmberAt = 0;
  this.nextPursuerAt = 0;
  s.player.x = W.width / 2;
  s.player.y = 515;
  s.crossroadChoice = next.id;
  s.crossroadProgress = 0;
  s.relicChoices = rollRelics(s.relics, this.random);
  s.status = 'relic';
  return true;
 }
 chooseRelic(id: RelicId): boolean {
  const s = this.state;
  if (s.status !== 'relic' || !s.relicChoices.some(choice => choice.id === id)) return false;
  const beforeHp = s.player.hp;
  const beforeWatch = s.timeStopCharges;
  const def = applyRelic(s, id);
  if (!def) return false;
  s.relicChoices = [];
  s.status = 'running';
  this.onSound?.('chestPickup');
  const healed = Math.max(0, Math.round(s.player.hp - beforeHp));
  if (healed > 0) this.effect('text', s.player, 0x9ef7c6, 0, 1.3, 0, `체력 +${healed}`);
  if (s.timeStopCharges > beforeWatch) this.effect('text', { x: s.player.x, y: s.player.y - 22 }, 0x9ecbff, 0, 1.3, 0, `시간 정지 +${s.timeStopCharges - beforeWatch}`);
  this.onCheckpoint?.(this.createCheckpoint());
  return true;
 }
 createCheckpoint(): RunCheckpoint {
  const s = this.state;
  return {
   runId: s.runId,
   hero: s.hero,
   rank: s.rank,
   act: s.act === 3 ? 3 : 2,
   actNode: s.actNode,
   route: [...s.route],
   elapsed: s.elapsed,
   playerHp: s.player.hp,
   playerMaxHp: s.player.maxHp,
   playerShield: s.player.shield,
   level: s.level,
   xp: s.xp,
   xpNext: s.xpNext,
   weaponLevel: s.weaponLevel,
   evolved: s.evolved,
   skills: { ...s.skills },
   passives: { ...s.passives },
   relics: [...s.relics],
   blessings: { ...s.blessings },
   relicStats: { ...s.relicStats },
   rerolls: s.rerolls,
   timeStopCharges: s.timeStopCharges,
   kills: s.kills,
   spawned: s.spawned,
   escaped: s.escaped,
   bosses: s.bosses,
   gold: s.gold,
   goldRaw: this.goldRaw,
   report: structuredClone(this.report),
   finalBossName: s.finalBossName,
  };
 }
 private effect(kind: Effect['kind'], at: Vec, color: number, radius: number, duration: number, angle = 0, text?: string, to?: Vec, halfAngle?: number) {
  const effects = this.state.effects; if (effects.length >= W.maxEffects) effects.shift(); const effect: Effect = { id: ++this.serial, kind, x: at.x, y: at.y, color, radius, life: duration, duration, angle, text, halfAngle, x2: to?.x, y2: to?.y }; effects.push(effect); return effect;
 }
 result(): RunResult {
  const s = this.state;
  return {
   runId: s.runId, hero: s.hero, time: s.elapsed, level: s.level, kills: s.kills, bosses: s.bosses, gold: s.gold,
   cleared: s.status === 'victory', outcome: s.status === 'victory' ? 'victory' : s.status === 'gameover' ? 'defeat' : 'abandoned',
   rank: s.rank, act: s.act, nodeId: s.actNode, route: [...s.route], finalBoss: s.finalBossName,
   worldCleared: s.status === 'victory' && !s.singleAct && s.act === 3,
   report: structuredClone(this.report),
   combat: { spawned: s.spawned, killed: s.kills, missed: s.spawned - s.kills, escaped: s.escaped, withdrawn: s.withdrawn, remaining: s.enemies.filter(e => e.hp > 0).length, killRate: s.spawned ? s.kills / s.spawned * 100 : 0, missRate: s.spawned ? (s.spawned - s.kills) / s.spawned * 100 : 0 },
  };
 }
}
