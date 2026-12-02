import { attackTiming } from './combat-scaling';
import { BALANCE, SKILLS } from './config';
import { weaponRules } from './hero-balance';
import type { SkillId } from './types';

export function attackSkillStats(id: SkillId, rank: number, power: number, haste: number) {
 const skill = SKILLS[id];
 const timing = attackTiming(skill, rank, power, haste, BALANCE);
 return {
  ...timing,
  radius: skill.radius + (timing.level - 1) * (skill.radiusPerLevel ?? BALANCE.skillRadiusStep),
 };
}

export function warriorBlockLimit(level: number, evolved: boolean) {
 return evolved ? weaponRules.warrior.evolvedBlockLimit : weaponRules.warrior.blockLimit[level - 1];
}

export function archerHitLimit(level: number, evolved: boolean) {
 return evolved ? weaponRules.archer.evolvedHitLimit : weaponRules.archer.hitLimit[level - 1];
}
