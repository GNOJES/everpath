import type { growth } from './hero-balance';

export const weaponRanks = 5;
export const regularSkillRanks = 3;
export const meteorAfterglow = .22;
type Growth = typeof growth;

export function weaponDamage(base: number, multiplier: number, rank: number, evolved: boolean, rules: Growth) {
 return base * multiplier * (1 + (rank - 1) * rules.weaponDamageStep + rules.weaponLateDamageBonus[rank - 1]) * (evolved ? rules.weaponEvolutionDamage : 1);
}

export function weaponHaste(haste: number, rank: number, evolved: boolean, rules: Growth) {
 return haste + (rank - 1) * rules.weaponHasteStep + (evolved ? rules.weaponEvolutionHaste : 0);
}

// Redistribute only complete burn ticks. A moving target still takes the full impact.
export function blastParts(base: number, duration: number, effect: { interval: number; tickScale: number; impactShare: number }) {
 const ticks = Math.floor(duration / effect.interval + 1e-9);
 const burn = base * effect.tickScale;
 const upfront = burn * effect.impactShare;
 return { impact: base + upfront * ticks, tick: burn - upfront, ticks };
}

type Attack = { damageByRank?:number[]; cooldownByRank?:number[]; damage: number; cooldown: number; damagePerLevel?: number; hastePerLevel?: number };
export function attackTiming(skill: Attack, rank: number, power: number, haste: number, rules: Growth, basePower = 1) {
 const level = Math.min(rank, regularSkillRanks);
 const finalRank = rank === regularSkillRanks + 1;
 // Rank tables give unbuffed damage directly, including mastery.
 if (skill.damageByRank) return {
  level, finalRank,
  damage: skill.damageByRank[rank-1] * (power / basePower),
  cooldown: (skill.cooldownByRank?.[rank-1] ?? 0) / haste,
 };
 const rankHaste = 1 + (level - 1) * (skill.hastePerLevel ?? rules.skillHasteStep);
 return {
  level, finalRank,
  damage: power * skill.damage * (1 + (level - 1) * (skill.damagePerLevel ?? rules.skillDamageStep)) * (finalRank ? rules.finalSkillDamage : 1),
  cooldown: skill.cooldown / haste / rankHaste / (finalRank ? rules.finalSkillHaste : 1),
 };
}
