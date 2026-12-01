import { ATTACK_SKILL_UPGRADE, BALANCE, SKILLS } from './config';
import type { SkillId } from './types';

export function attackSkillStats(id: SkillId, rank: number, power: number, haste: number) {
 const skill = SKILLS[id];
 const level = Math.min(rank, BALANCE.skillMax);
 const finalRank = rank === ATTACK_SKILL_UPGRADE.rank;
 const rankHaste = 1 + (level - 1) * (skill.hastePerLevel ?? BALANCE.skillHasteStep);
 return {
  level, finalRank,
  damage: power * skill.damage * (1 + (level - 1) * BALANCE.skillDamageStep) * (finalRank ? ATTACK_SKILL_UPGRADE.damage : 1),
  cooldown: skill.cooldown / haste / rankHaste / (finalRank ? ATTACK_SKILL_UPGRADE.haste : 1),
  radius: skill.radius + (level - 1) * (skill.radiusPerLevel ?? BALANCE.skillRadiusStep),
 };
}

export function warriorBlockLimit(level: number, evolved: boolean) {
 return evolved ? 4 : 1 + Math.floor((level - 1) / 2);
}

export function archerHitLimit(level: number, evolved: boolean) {
 if (evolved) return 5;
 if (level >= 5) return 4;
 if (level >= 3) return 3;
 return level >= 2 ? 2 : 1;
}
