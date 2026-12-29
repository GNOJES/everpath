import enemyBalance from '../data/balance/enemies.json';
import { weaponRanks, regularSkillRanks, meteorAfterglow } from './combat-scaling';
import { effects, growth, weaponRules } from './hero-balance';
export { HEROES, SKILLS, EVOLUTIONS, PASSIVES } from './hero-balance';
import type { Enemy, EnemyKind, SkillConfig, PermanentId } from './types';
export const DEFAULT_SFX_VOLUME = .7;
export const WORLD = { width: 432, height: 768, scrollSpeed: 42, enemyDrift: 2.8, playerRadius: 12, minY: 38, margin: 22, joystickRadius: 48, joystickDeadzone: 7, invincibility: .4, maxEnemies: 100, maxProjectiles: 180, maxEffects: 60, maxHazards: 12 };
export const BALANCE = { ...growth, firstSpawn: 0, spawnInterval: .96, minSpawnInterval: .39, spawnRateRamp: .0032, initialXp: 16, xpGrowth: 1.18, xpIncrement: 4, weaponMax: weaponRanks, skillMax: regularSkillRanks, passiveMax: 5, speedMax: 3, permanentMax: 20, baseCost: 24, costGrowth: 1.5, eliteAfter: 80, goldPerKill: 1, regularXpScale: 1.42, bossGold: 40, bossXp: 40, enemyHpGrowth: .0044, enemySpeedGrowth: .0008, maxEnemySpeedScale: 1.8 };
export const SHIELD_RECHARGE = effects.shield.recharge;
export const FROST_AURA = effects.frost;
export const WIND_WARD = effects.windWard;
export const METEOR_SHOWER = { ...effects.meteor, afterglow: meteorAfterglow };
export const GRAVITY_WELL = effects.gravity;
export const ENEMIES = enemyBalance.units;
export const PERMANENT: Record<PermanentId, { name: string; subtitle: string; icon: string; step: number; steps?: number[]; description: string }> = {
 attack: { name: '힘의 맹세', subtitle: 'MIGHT', icon: 'sword', step: growth.permanentAttack[0], steps: growth.permanentAttack, description: '공격력' }, hp: { name: '참나무 심장', subtitle: 'VITALITY', icon: 'heart', step: growth.permanentHp[0], steps: growth.permanentHp, description: '최대 체력' }, speed: { name: '바람의 걸음', subtitle: 'SWIFTNESS', icon: 'wind', step: growth.permanentSpeed[0], steps: growth.permanentSpeed, description: '이동속도' }, gold: { name: '황금의 축복', subtitle: 'FORTUNE', icon: 'coin', step: .025, description: '골드 획득량' },
 reroll: { name: '강화 다시 뽑기', subtitle: 'REROLL', icon: 'book', step: 0, description: '강화 다시 뽑기' },
 timeStop: { name: '시간의 회중시계', subtitle: 'TIME STOP', icon: 'watch', step: 0, description: '시간의 회중시계' },
};
// Each band contributes only the ranks bought within that band.
export function permanentBonus(id: PermanentId, level: number) {
 const { step, steps } = PERMANENT[id];
 if (!steps) return level * step;
 return steps.reduce((sum, rate, i) => sum + Math.max(0, Math.min(5, level - 5 * i)) * rate, 0);
}
export const BOSS_PATTERN = { windup: 1.15, dashSpeed: 660, dashDuration: .25, recover: 1.6, chase: 3.2, slamRadius: 75, slamDelay: 1.35, slamDamage: 1.4 };
export const PAIRED_GRORM = { recover: 2.15, slamRadius: 60 };
export const FIRST_GRORM = { volleyRange: 150, volleySpeed: 205, volleyDamage: .72 };
export const WARDEN_ATTACKS = ['roots', 'fan', 'ring', 'diagonal'] as const;
export const WARDEN_FAN = { radius: 245 + WORLD.playerRadius, halfAngle: .42, windup: .90, enragedWindup: .78 };
export const nextWardenAttack = (index = 0) => WARDEN_ATTACKS[index % WARDEN_ATTACKS.length];
export const wardenRingCount = (enraged: boolean) => enraged ? 14 : 10;


export const CAMPAIGN = { finalAt: 600, approachAt: 585, reinforcementInterval: 4, maxReinforcements: 3, clearGold: 300, arenaHeal: .2, rankMax: 3 };
export const ACT3_RESERVES = { delay: 10, interval: 2.5, regularLimit: 3 };
export const TIME_STOP = { maxCharges: 3, duration: 2, prices: [180, 320, 500] };
export const PICKUPS = { chestLandingY: 598, chestFlight: .35, from: 180, healChance: .0028, maxHeals: 2, healFraction: .50, coinChance: .012, coinGold: 10, firstChestGold: 150, radius: 30 };
export const REROLL_PRICES = [1500, 3000, 5000] as const;
export const FLOWER_VINES = { offset: 72, halfWidth: 18, halfHeight: 72, delay: .95, duration: 1.1 };
export const permanentLimit = (id: PermanentId) => id === 'timeStop' ? TIME_STOP.maxCharges : id === 'reroll' ? REROLL_PRICES.length : BALANCE.permanentMax;
export const WARRIOR_PARRY = weaponRules.warrior;
export const BLAST_ARROW_AIM_RANGE = effects.blastArrow.aimRange;
export const ARCHER_FIELDS = {
 burnInterval: effects.blastArrow.interval,
};
export const ATTACK_SKILL_UPGRADE = {
 rank: BALANCE.skillMax + 1, damage: growth.finalSkillDamage, haste: growth.finalSkillHaste,
 description: `3단계 대비 피해 +${Number(((growth.finalSkillDamage - 1) * 100).toFixed(2))}%, 발동 빈도 +${Number(((growth.finalSkillHaste - 1) * 100).toFixed(2))}%.`,
};
export const skillRankLimit = (skill: SkillConfig) => skill.maxRank ?? (skill.damage > 0 ? ATTACK_SKILL_UPGRADE.rank : BALANCE.skillMax);
export const warriorSweepAngle = (level: number, evolved: boolean) =>
 (weaponRules.warrior.halfAngle + (level - 1) * weaponRules.warrior.angleStep + (evolved ? weaponRules.warrior.evolvedAngleBonus : 0)) * Math.PI / 180;

export const isBoss = (kind: EnemyKind) => kind === 'boss' || kind === 'briar' || kind === 'warden';

export const bossDefeats = {
 2: { duration: .52, color: 0xf2c28b, radius: 110 },
 4: { duration: .66, color: 0xa8d7f4, radius: 124 },
 6: { duration: .75, color: 0x97e594, radius: 134 },
 8: { duration: .85, color: 0xf5a1c3, radius: 146 },
 10: { duration: 1.6, color: 0xcb9af4, radius: 220 },
} as const;
export function bossDefeatMinute(enemy: Enemy): keyof typeof bossDefeats {
 if (enemy.kind === 'warden') return 10;
 if (enemy.middleWave === 480) return 8;
 if (enemy.kind === 'briar') return 6;
 return enemy.middleWave === 240 ? 4 : 2;
}
export function enemyDefeatDuration(enemy: Enemy) {
 return isBoss(enemy.kind) ? bossDefeats[bossDefeatMinute(enemy)].duration : .28;
}
