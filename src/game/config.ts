import { weaponRanks, regularSkillRanks, meteorAfterglow } from './combat-scaling';
import { effects, growth, weaponRules } from './hero-balance';
export { HEROES, SKILLS, EVOLUTIONS, PASSIVES } from './hero-balance';
import type { EnemyKind, SkillConfig, PermanentId } from './types';
export const DEFAULT_SFX_VOLUME = .7;
export const WORLD = { width: 432, height: 768, scrollSpeed: 42, enemyDrift: 2.8, playerRadius: 12, minY: 38, margin: 22, joystickRadius: 48, joystickDeadzone: 7, invincibility: .4, maxEnemies: 100, maxProjectiles: 180, maxEffects: 60, maxHazards: 12 };
export const BALANCE = { ...growth, firstSpawn: 0, spawnInterval: .96, minSpawnInterval: .39, spawnRateRamp: .0032, initialXp: 16, xpGrowth: 1.18, xpIncrement: 4, weaponMax: weaponRanks, skillMax: regularSkillRanks, passiveMax: 5, speedMax: 3, permanentMax: 20, baseCost: 24, costGrowth: 1.5, eliteAfter: 80, goldPerKill: 1, regularXpScale: 1.42, bossGold: 40, bossXp: 40, enemyHpGrowth: .0044, enemySpeedGrowth: .0008, maxEnemySpeedScale: 1.8, recoveryChoiceThreshold: .30 };
export const SHIELD_RECHARGE = effects.shield.recharge;
export const FROST_AURA = effects.frost;
export const METEOR_SHOWER = { ...effects.meteor, afterglow: meteorAfterglow };
export const GRAVITY_WELL = effects.gravity;
export const ENEMIES: Record<EnemyKind, { hp: number; speed: number; damage: number; radius: number; xp: number; name: string }> = {
 slime: { hp: 21, speed: 27, damage: 9, radius: 13, xp: 2, name: '이끼 슬라임' },
 goblin: { hp: 28, speed: 49, damage: 12, radius: 12, xp: 3, name: '가시 고블린' },
 bat: { hp: 19, speed: 63, damage: 8, radius: 10, xp: 2, name: '황혼 박쥐' },
 skeleton: { hp: 32, speed: 29, damage: 13, radius: 12, xp: 4, name: '해골 궁수' },
 brute: { hp: 59, speed: 31, damage: 22, radius: 20, xp: 8, name: '가시 갑주병' },
 shaman: { hp: 33, speed: 26, damage: 16, radius: 13, xp: 6, name: '독안개 주술사' },
 warden: { hp: 12000, speed: 31, damage: 34, radius: 34, xp: 150, name: '모르바 · 뿌리의 군주' },
 boss: { hp: 820, speed: 34, damage: 25, radius: 29, xp: 40, name: '그롬 · 숲을 삼킨 자' },
 briar: { hp: 1700, speed: 26, damage: 22, radius: 27, xp: 50, name: '바르크 · 가시 포격수' },
};
export const PERMANENT: Record<PermanentId, { name: string; subtitle: string; icon: string; step: number; description: string }> = {
 attack: { name: '힘의 맹세', subtitle: 'MIGHT', icon: 'sword', step: .06, description: '공격력' }, hp: { name: '참나무 심장', subtitle: 'VITALITY', icon: 'heart', step: .06, description: '최대 체력' }, speed: { name: '바람의 걸음', subtitle: 'SWIFTNESS', icon: 'wind', step: .01, description: '이동속도' }, gold: { name: '황금의 축복', subtitle: 'FORTUNE', icon: 'coin', step: .025, description: '골드 획득량' },
 reroll: { name: '강화 다시 뽑기', subtitle: 'REROLL', icon: 'book', step: 0, description: '강화 다시 뽑기' },
 timeStop: { name: '시간의 회중시계', subtitle: 'TIME STOP', icon: 'watch', step: 0, description: '시간의 회중시계' },
};
export const BOSS_PATTERN = { windup: 1.15, dashSpeed: 660, dashDuration: .25, recover: 1.6, chase: 3.2, slamRadius: 75, slamDelay: 1.35, slamDamage: 1.4 };
export const PAIRED_GRORM = { recover: 2.15, slamRadius: 60 };
export const FIRST_GRORM = { volleyRange: 150, volleySpeed: 205, volleyDamage: .72 };

export const CAMPAIGN = { finalAt: 600, approachAt: 585, arenaLimit: 100, reinforcementInterval: 4, maxReinforcements: 3, clearGold: 300, arenaHeal: .2, rankMax: 3 };
export const TIME_STOP = { maxCharges: 3, duration: 2, prices: [180, 320, 500] };
export const PICKUPS = { from: 180, healChance: .0028, maxHeals: 2, healFraction: .50, coinChance: .012, coinGold: 10, firstChestGold: 150, radius: 30 };
export const REROLL_PRICES = [1500, 3000, 5000] as const;
export const FLOWER_VINES = { offset: 72, halfWidth: 18, halfHeight: 72, delay: .95, duration: 1.1 };
export const permanentLimit = (id: PermanentId) => id === 'timeStop' ? TIME_STOP.maxCharges : id === 'reroll' ? REROLL_PRICES.length : BALANCE.permanentMax;
export const WARRIOR_PARRY = weaponRules.warrior;
export const BLAST_ARROW_AIM_RANGE = effects.blastArrow.aimRange;
export const ARCHER_FIELDS = {
 duration: effects.snare.duration, snareSlow: effects.snare.slow, snareRadius: effects.snare.radius,
 snareRadiusStep: effects.snare.radiusStep, burnInterval: effects.blastArrow.interval, burnDamageScale: effects.blastArrow.tickScale,
};
export const ATTACK_SKILL_UPGRADE = {
 rank: BALANCE.skillMax + 1, damage: growth.finalSkillDamage, haste: growth.finalSkillHaste,
 description: `3단계 대비 피해 +${Number(((growth.finalSkillDamage - 1) * 100).toFixed(2))}%, 발동 빈도 +${Number(((growth.finalSkillHaste - 1) * 100).toFixed(2))}%.`,
};
export const skillRankLimit = (skill: SkillConfig) => skill.maxRank ?? (skill.damage > 0 ? ATTACK_SKILL_UPGRADE.rank : BALANCE.skillMax);
export const warriorSweepAngle = (level: number, evolved: boolean) =>
 (weaponRules.warrior.halfAngle + (level - 1) * weaponRules.warrior.angleStep + (evolved ? weaponRules.warrior.evolvedAngleBonus : 0)) * Math.PI / 180;

export const isBoss = (kind: EnemyKind) => kind === 'boss' || kind === 'briar' || kind === 'warden';
